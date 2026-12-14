import { randomBytes } from "node:crypto";
import { Prisma, type BookingStatus } from "@prisma/client";
import { prisma } from "./db";
import { dbDate, getPriceTable, getSettings } from "./season";
import { addDays, diffDays, toISO, todayISO, type ISODate } from "./domain/dates";
import { validateStay } from "./domain/rules";
import { rankUnits } from "./domain/allocation";
import { computeQuote, PricingError, type AddonDef, type Quote } from "./domain/pricing";

export const ACTIVE: BookingStatus[] = ["OPTION", "CONFIRMED", "PAID"];

export class BookingError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

type Tx = Prisma.TransactionClient;

function isOverlapError(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e);
  return msg.includes("Booking_no_overlap") || msg.includes("23P01");
}

function isRetryable(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e);
  return msg.includes("deadlock detected") || msg.includes("40P01") || msg.includes("40001");
}

/**
 * Zapisy zmieniające zajętość jachtów wykonujemy po kolei (blokada doradcza na czas transakcji).
 * Przy ruchu jednej firmy czarterowej to nic nie kosztuje, a usuwa zakleszczenia
 * przy równoczesnych rezerwacjach tego samego terminu. EXCLUDE w bazie zostaje ostatnią linią obrony.
 */
export async function lockBookings(tx: Tx) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(4207001)`;
}

/** Opcje bez wpłaty po terminie wracają do puli. */
export async function expireOptions(now = new Date(), db: Tx | typeof prisma = prisma) {
  // Najpierw tani odczyt bez blokad – zwykle nie ma nic do wygaszenia.
  const expired = await db.booking.findMany({
    where: { status: "OPTION", optionExpiresAt: { lt: now } },
    select: { id: true },
  });
  if (!expired.length) return 0;
  await db.booking.updateMany({ where: { id: { in: expired.map((b) => b.id) } }, data: { status: "EXPIRED" } });
  await db.bookingEvent.createMany({
    data: expired.map((b) => ({ bookingId: b.id, actor: "system", type: "status", message: "Opcja wygasła bez wpłaty – termin wrócił do puli" })),
  });
  return expired.length;
}

function overlapWhere(start: ISODate, end: ISODate, excludeId?: string): Prisma.BookingWhereInput {
  return {
    status: { in: ACTIVE },
    startDate: { lt: dbDate(end) },
    endDate: { gt: dbDate(start) },
    ...(excludeId ? { id: { not: excludeId } } : {}),
  };
}

export async function freeYachts(start: ISODate, end: ISODate, opts: { typeId?: string; excludeBookingId?: string } = {}, db: Tx | typeof prisma = prisma) {
  return db.yacht.findMany({
    where: {
      active: true,
      ...(opts.typeId ? { yachtTypeId: opts.typeId } : {}),
      bookings: { none: overlapWhere(start, end, opts.excludeBookingId) },
    },
    orderBy: { sortOrder: "asc" },
  });
}

async function addonDefs(db: Tx | typeof prisma, sizeClass: "UP_TO_9M" | "OVER_9M"): Promise<AddonDef[]> {
  const all = await db.addon.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } });
  return all
    .filter((a) => !(a.code === "SPRZATANIE_9" && sizeClass === "OVER_9M") && !(a.code === "SPRZATANIE_9PLUS" && sizeClass === "UP_TO_9M"))
    .map((a) => ({ id: a.id, code: a.code, name: a.name, pricing: a.pricing, price: a.price, mandatory: a.mandatory }));
}

export async function customerSeasons(customerId: string | null | undefined, before: ISODate, db: Tx | typeof prisma = prisma) {
  if (!customerId) return { seasons: 0, isSchoolStudent: false };
  const c = await db.customer.findUnique({
    where: { id: customerId },
    include: { bookings: { where: { status: { in: ["CONFIRMED", "PAID"] }, endDate: { lte: dbDate(before) } }, select: { startDate: true } } },
  });
  if (!c) return { seasons: 0, isSchoolStudent: false };
  const years = new Set(c.bookings.map((b) => b.startDate.getUTCFullYear()));
  return { seasons: years.size + c.previousSeasons, isSchoolStudent: c.isSchoolStudent };
}

export async function quoteFor(args: {
  yachtTypeId: string;
  start: ISODate;
  end: ISODate;
  selectedAddons?: { addonId: string; quantity?: number }[];
  customerId?: string | null;
  manualDiscountPercent?: number;
  bookedOn?: ISODate;
  db?: Tx | typeof prisma;
}): Promise<Quote> {
  const db = args.db ?? prisma;
  // Wszystko przez ten sam `db`: w transakcji nie sięgamy po drugie połączenie z puli.
  const { pricing } = await getSettings(undefined, db);
  const table = await getPriceTable(undefined, db);
  const type = await db.yachtType.findUniqueOrThrow({ where: { id: args.yachtTypeId } });
  const periods = table.get(args.yachtTypeId) ?? [];
  const cs = await customerSeasons(args.customerId, args.start, db);
  return computeQuote({
    start: args.start,
    end: args.end,
    periods,
    addons: await addonDefs(db, type.sizeClass),
    selectedAddons: args.selectedAddons ?? [],
    discount: {
      customerSeasons: cs.seasons,
      isSchoolStudent: cs.isSchoolStudent,
      daysBeforeStart: diffDays(args.bookedOn ?? todayISO(), args.start),
      multipleYachts: false,
      manualPercent: args.manualDiscountPercent,
    },
    settings: pricing,
  });
}

export async function availableAddons(yachtTypeId: string) {
  const type = await prisma.yachtType.findUniqueOrThrow({ where: { id: yachtTypeId } });
  return addonDefs(prisma, type.sizeClass);
}

/** Wyszukiwanie dla klienta: typy jachtów z wolnym egzemplarzem i ceną. */
export async function searchTypes(start: ISODate, end: ISODate, people?: number) {
  await expireOptions();
  const types = await prisma.yachtType.findMany({
    where: { bookableOnline: true, ...(people ? { maxPeople: { gte: people } } : {}) },
    orderBy: { sortOrder: "asc" },
  });
  const free = await freeYachts(start, end);
  const freeByType = new Map<string, number>();
  for (const y of free) freeByType.set(y.yachtTypeId, (freeByType.get(y.yachtTypeId) ?? 0) + 1);
  const out = [];
  for (const t of types) {
    const freeCount = freeByType.get(t.id) ?? 0;
    if (!freeCount) continue;
    try {
      const q = await quoteFor({ yachtTypeId: t.id, start, end });
      out.push({ type: t, freeCount, quote: q });
    } catch (e) {
      if (!(e instanceof PricingError)) throw e;
    }
  }
  await prisma.searchLog.create({ data: { startDate: dbDate(start), endDate: dbDate(end), people: people ?? null, results: out.length } });
  return out;
}

function newNumber(year: number) {
  return `R${String(year).slice(2)}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

export interface CustomerInput {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  licenseNumber?: string;
  address?: string;
  marketingConsent?: boolean;
}

/**
 * Tworzy rezerwację (opcję na X godzin) na wolnym egzemplarzu wybranego typu
 * albo na konkretnym jachcie. Ostateczną ochronę przed podwójną rezerwacją
 * daje ograniczenie EXCLUDE w bazie – przy kolizji próbujemy kolejnego egzemplarza.
 */
export async function createBooking(input: {
  yachtTypeId?: string;
  yachtId?: string;
  start: ISODate;
  end: ISODate;
  people: number;
  customer?: CustomerInput;
  addons?: { addonId: string; quantity?: number }[];
  source?: string;
  actor: string;
  kind?: "BOOKING" | "BLOCK";
  status?: "OPTION" | "CONFIRMED";
  notes?: string;
  skipRules?: boolean; // panel admina może wpisać termin spoza reguł
}) {
  const { rules, raw } = await getSettings();
  const kind = input.kind ?? "BOOKING";
  if (!input.skipRules && kind === "BOOKING") {
    const err = validateStay(input.start, input.end, rules, todayISO());
    if (err) throw new BookingError(err.code, err.message);
    if (!raw.bookingOpen) throw new BookingError("CLOSED", "Rezerwacje online są chwilowo wyłączone.");
  }
  if (input.end <= input.start) throw new BookingError("INVALID_DATES", "Niepoprawny termin.");

  await expireOptions();

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        await lockBookings(tx);
        let yachtId = input.yachtId;
        let yachtTypeId = input.yachtTypeId;
        if (yachtId) {
          const y = await tx.yacht.findUniqueOrThrow({ where: { id: yachtId } });
          yachtTypeId = y.yachtTypeId;
          const clash = await tx.booking.findFirst({ where: { yachtId, ...overlapWhere(input.start, input.end) } });
          if (clash) throw new BookingError("TAKEN", `Jacht jest zajęty w tym terminie (rezerwacja ${clash.number}).`);
        } else {
          const free = await freeYachts(input.start, input.end, { typeId: yachtTypeId }, tx);
          if (!free.length) throw new BookingError("TAKEN", "Ten jacht jest już zajęty w wybranym terminie. Wybierz inny termin lub jacht.");
          const near = await tx.booking.findMany({
            where: {
              yachtId: { in: free.map((y) => y.id) },
              status: { in: ACTIVE },
              startDate: { lt: dbDate(addDays(input.end, 28)) },
              endDate: { gt: dbDate(addDays(input.start, -28)) },
            },
            select: { yachtId: true, startDate: true, endDate: true },
          });
          const ranked = rankUnits(
            free.map((y) => ({ id: y.id, ranges: near.filter((b) => b.yachtId === y.id).map((b) => ({ start: toISO(b.startDate), end: toISO(b.endDate) })) })),
            input.start,
            input.end,
          );
          yachtId = ranked[attempt % ranked.length];
        }

        let customerId: string | null = null;
        if (input.customer) {
          const c = input.customer;
          const email = c.email.trim().toLowerCase();
          const saved = await tx.customer.upsert({
            where: { email },
            update: {
              firstName: c.firstName,
              lastName: c.lastName,
              phone: c.phone,
              ...(c.licenseNumber ? { licenseNumber: c.licenseNumber } : {}),
              ...(c.address ? { address: c.address } : {}),
              ...(c.marketingConsent ? { marketingConsent: true } : {}),
            },
            create: { email, firstName: c.firstName, lastName: c.lastName, phone: c.phone, licenseNumber: c.licenseNumber ?? "", address: c.address ?? "", marketingConsent: !!c.marketingConsent },
          });
          customerId = saved.id;
        }

        let quote: Quote | null = null;
        if (kind === "BOOKING") {
          try {
            quote = await quoteFor({ yachtTypeId: yachtTypeId!, start: input.start, end: input.end, selectedAddons: input.addons, customerId, db: tx });
          } catch (e) {
            if (e instanceof PricingError) throw new BookingError("NO_PRICE", "Brak cennika dla tego terminu.");
            throw e;
          }
        }
        const status = kind === "BLOCK" ? "CONFIRMED" : (input.status ?? "OPTION");
        const booking = await tx.booking.create({
          data: {
            number: kind === "BLOCK" ? `B-${randomBytes(3).toString("hex").toUpperCase()}` : newNumber(Number(input.start.slice(0, 4))),
            kind,
            status,
            yachtId: yachtId!,
            customerId,
            startDate: dbDate(input.start),
            endDate: dbDate(input.end),
            people: input.people,
            totalPrice: quote?.total ?? 0,
            priceBreakdown: quote ? (quote as unknown as Prisma.InputJsonValue) : Prisma.JsonNull,
            optionExpiresAt: status === "OPTION" ? new Date(Date.now() + raw.optionHoldHours * 3600_000) : null,
            accessToken: randomBytes(24).toString("base64url"),
            source: input.source ?? "online",
            notes: input.notes ?? "",
            addons: quote
              ? { create: quote.addons.map((a) => ({ addonId: a.addonId, quantity: a.quantity, total: a.total })) }
              : undefined,
            events: {
              create: {
                actor: input.actor,
                type: "created",
                message: kind === "BLOCK" ? "Utworzono blokadę serwisową" : `Utworzono rezerwację (${status === "OPTION" ? `opcja ${raw.optionHoldHours} h` : "potwierdzona"})`,
              },
            },
          },
          include: { yacht: { include: { yachtType: true } }, customer: true },
        });
        return booking;
      });
    } catch (e) {
      if ((isOverlapError(e) && !input.yachtId) || isRetryable(e)) continue; // ktoś nas wyprzedził – spróbuj ponownie
      if (isOverlapError(e)) throw new BookingError("TAKEN", "Jacht został właśnie zarezerwowany przez kogoś innego.");
      throw e;
    }
  }
  throw new BookingError("TAKEN", "Ten jacht jest już zajęty w wybranym terminie.");
}

const STATUS_LABEL: Record<BookingStatus, string> = {
  OPTION: "wstępna (czeka na zaliczkę)",
  CONFIRMED: "potwierdzona",
  PAID: "opłacona",
  CANCELLED: "anulowana",
  EXPIRED: "wygasła",
};
export const statusLabel = (s: BookingStatus) => STATUS_LABEL[s];

/** Zmiana rezerwacji z panelu: status, jacht, termin. */
export async function updateBooking(
  id: string,
  change: { status?: BookingStatus; yachtId?: string; start?: ISODate; end?: ISODate; notes?: string; recalcPrice?: boolean; extendOptionHours?: number },
  actor: string,
) {
  try {
    return await prisma.$transaction(async (tx) => {
      await lockBookings(tx);
      const b = await tx.booking.findUniqueOrThrow({ where: { id }, include: { yacht: true, addons: true } });
      const start = change.start ?? toISO(b.startDate);
      const end = change.end ?? toISO(b.endDate);
      if (end <= start) throw new BookingError("INVALID_DATES", "Dzień zwrotu musi być po dniu przyjazdu.");
      const yachtId = change.yachtId ?? b.yachtId;
      const status = change.status ?? b.status;
      const msgs: string[] = [];

      if (ACTIVE.includes(status) && (yachtId !== b.yachtId || start !== toISO(b.startDate) || end !== toISO(b.endDate) || !ACTIVE.includes(b.status))) {
        const clash = await tx.booking.findFirst({ where: { yachtId, ...overlapWhere(start, end, id) }, include: { yacht: true } });
        if (clash) throw new BookingError("TAKEN", `Kolizja z ${clash.kind === "BLOCK" ? "blokadą" : "rezerwacją"} ${clash.number} na ${clash.yacht.name}.`);
      }

      const data: Prisma.BookingUpdateInput = {};
      if (status !== b.status) {
        data.status = status;
        msgs.push(`Status: ${statusLabel(b.status)} → ${statusLabel(status)}`);
        if (status !== "OPTION") data.optionExpiresAt = null;
      }
      if (change.extendOptionHours && status === "OPTION") {
        data.optionExpiresAt = new Date(Date.now() + change.extendOptionHours * 3600_000);
        msgs.push(`Przedłużono opcję o ${change.extendOptionHours} h`);
      }
      if (yachtId !== b.yachtId) {
        const y = await tx.yacht.findUniqueOrThrow({ where: { id: yachtId } });
        data.yacht = { connect: { id: yachtId } };
        msgs.push(`Jacht: ${b.yacht.name} → ${y.name}`);
      }
      if (start !== toISO(b.startDate) || end !== toISO(b.endDate)) {
        data.startDate = dbDate(start);
        data.endDate = dbDate(end);
        msgs.push(`Termin: ${toISO(b.startDate)}–${toISO(b.endDate)} → ${start}–${end}`);
      }
      if (change.notes !== undefined && change.notes !== b.notes) {
        data.notes = change.notes;
        msgs.push("Zmieniono notatki");
      }
      if (change.recalcPrice && b.kind === "BOOKING") {
        const y = await tx.yacht.findUniqueOrThrow({ where: { id: yachtId } });
        const q = await quoteFor({
          yachtTypeId: y.yachtTypeId, start, end, customerId: b.customerId, db: tx,
          selectedAddons: b.addons.map((a) => ({ addonId: a.addonId, quantity: a.quantity })),
          bookedOn: toISO(b.createdAt),
        });
        data.totalPrice = q.total;
        data.priceBreakdown = q as unknown as Prisma.InputJsonValue;
        msgs.push(`Przeliczono cenę: ${(q.total / 100).toFixed(2)} zł`);
      }
      if (!msgs.length) return { booking: b, changes: [] as string[] };
      data.events = { create: msgs.map((m) => ({ actor, type: "change", message: m })) };
      const updated = await tx.booking.update({ where: { id }, data });
      return { booking: updated, changes: msgs };
    });
  } catch (e) {
    if (isOverlapError(e)) throw new BookingError("TAKEN", "Ten jacht jest zajęty w wybranym terminie.");
    throw e;
  }
}

export async function bookingByToken(token: string) {
  return prisma.booking.findUnique({
    where: { accessToken: token },
    include: { yacht: { include: { yachtType: true } }, customer: true, addons: { include: { addon: true } }, payments: true },
  });
}
