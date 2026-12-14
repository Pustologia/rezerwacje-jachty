/**
 * Dane startowe: flota (prisma/fleet.ts) i cennik z szatanek.pl/czartery/cennik-czarterow,
 * okresy przesunięte na kalendarz 2027 (granice w sezonie na soboty).
 * Typy spoza FLEET (np. z poprzedniej wersji danych) są wyłączane z rezerwacji online
 * razem z egzemplarzami – nic nie jest kasowane.
 */
import { Prisma, PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { FLEET, unitName } from "./fleet";

const prisma = new PrismaClient();
const d = (s: string) => new Date(s + "T00:00:00Z");

const PERIODS_2027 = [
  { code: "P0", name: "do 30.04", start: "2027-01-01", end: "2027-04-30" },
  { code: "P1", name: "majówka", start: "2027-04-30", end: "2027-05-03" },
  { code: "P2", name: "maj", start: "2027-05-03", end: "2027-06-03" },
  { code: "P3", name: "Boże Ciało", start: "2027-06-03", end: "2027-06-07" },
  { code: "P4", name: "czerwiec", start: "2027-06-07", end: "2027-06-19" },
  { code: "P5", name: "początek wakacji", start: "2027-06-19", end: "2027-06-26" },
  { code: "P6", name: "wakacje", start: "2027-06-26", end: "2027-08-14" },
  { code: "P7", name: "druga połowa sierpnia", start: "2027-08-14", end: "2027-08-28" },
  { code: "P8", name: "wrzesień", start: "2027-08-28", end: "2027-09-27" },
  { code: "P9", name: "jesień", start: "2027-09-27", end: "2028-01-01" },
];

const ADDONS = [
  { code: "SPRZATANIE_9", name: "Sprzątanie końcowe (jacht do 9 m)", pricing: "PER_BOOKING", price: 15000, mandatory: true },
  { code: "SPRZATANIE_9PLUS", name: "Sprzątanie końcowe (jacht powyżej 9 m)", pricing: "PER_BOOKING", price: 20000, mandatory: true },
  { code: "WC_CHEM", name: "WC chemiczne z materiałami", pricing: "PER_BOOKING", price: 8000 },
  { code: "OPROZNIENIE_WC", name: "Opróżnienie toalety po czarterze", pricing: "PER_BOOKING", price: 20000 },
  { code: "ZWIERZE", name: "Zwierzę na jachcie", pricing: "PER_BOOKING", price: 10000 },
  { code: "PARKING", name: "Parking w porcie (za dobę)", pricing: "PER_NIGHT", price: 2200 },
  { code: "SKIPER", name: "Skiper z wyżywieniem (od 250 zł netto/doba)", pricing: "ON_REQUEST", price: null },
  { code: "POSCIEL", name: "Pościel", pricing: "ON_REQUEST", price: null },
  { code: "PONTON", name: "Ponton z silnikiem", pricing: "ON_REQUEST", price: null },
  { code: "SUP", name: "Deska SUP", pricing: "ON_REQUEST", price: null },
] as const;

async function main() {
  await prisma.seasonSettings.upsert({
    where: { year: 2027 },
    update: {},
    create: { year: 2027, weeklyStart: d("2027-06-19"), weeklyEnd: d("2027-08-28") },
  });

  const periods = [];
  for (const p of PERIODS_2027) {
    periods.push(
      await prisma.pricePeriod.upsert({
        where: { year_code: { year: 2027, code: p.code } },
        update: { name: p.name, startDate: d(p.start), endDate: d(p.end) },
        create: { year: 2027, code: p.code, name: p.name, startDate: d(p.start), endDate: d(p.end) },
      }),
    );
  }

  for (const [order, t] of FLEET.entries()) {
    const data = {
      model: t.model,
      shortName: t.shortName,
      yearLabel: t.years,
      berths: t.berths,
      maxPeople: t.maxPeople,
      category: "SAIL" as const,
      sizeClass: t.size,
      licenseRequired: true,
      depositAmount: t.deposit * 100,
      features: t.features,
      bookableOnline: true,
      sortOrder: order,
      lead: t.lead,
      photo: t.photo,
      specs: t.specs as unknown as Prisma.InputJsonValue,
      sections: t.sections as unknown as Prisma.InputJsonValue,
      description: "",
    };
    const type = await prisma.yachtType.upsert({ where: { slug: t.slug }, update: data, create: { slug: t.slug, ...data } });
    for (const [i, p] of periods.entries()) {
      await prisma.typePrice.upsert({
        where: { yachtTypeId_periodId: { yachtTypeId: type.id, periodId: p.id } },
        update: { pricePerNight: t.prices[i] * 100 },
        create: { yachtTypeId: type.id, periodId: p.id, pricePerNight: t.prices[i] * 100 },
      });
    }
    // Egzemplarze: dokładnie t.units aktywnych. Nazwy nadane ręcznie (inne niż automatyczne) zostają.
    const units = await prisma.yacht.findMany({ where: { yachtTypeId: type.id }, orderBy: [{ active: "desc" }, { sortOrder: "asc" }] });
    for (let i = 0; i < Math.max(units.length, t.units); i++) {
      const u = units[i];
      const active = i < t.units;
      const sortOrder = order * 100 + i;
      if (!u) {
        await prisma.yacht.create({ data: { yachtTypeId: type.id, name: unitName(t, i), sortOrder } });
        continue;
      }
      const autoName = /#\d+$| nr \d+$| [A-Z]$/.test(u.name);
      await prisma.yacht.update({ where: { id: u.id }, data: { active, sortOrder, ...(autoName ? { name: unitName(t, i) } : {}) } });
      if (u.active && !active) console.warn(`Wyłączono nadmiarowy egzemplarz ${u.name}`);
    }
  }

  // Poza ofertą: typy spoza FLEET nie są widoczne dla klientów, ich egzemplarze znikają z kalendarza.
  const offered = FLEET.map((t) => t.slug);
  const hidden = await prisma.yachtType.updateMany({ where: { slug: { notIn: offered }, bookableOnline: true }, data: { bookableOnline: false } });
  await prisma.yacht.updateMany({ where: { active: true, yachtType: { slug: { notIn: offered } } }, data: { active: false } });
  if (hidden.count) console.log(`Ukryto ${hidden.count} typów spoza oferty.`);

  for (const [i, a] of ADDONS.entries()) {
    await prisma.addon.upsert({
      where: { code: a.code },
      update: { name: a.name, pricing: a.pricing, price: a.price, mandatory: "mandatory" in a ? a.mandatory : false, sortOrder: i },
      create: { code: a.code, name: a.name, pricing: a.pricing, price: a.price, mandatory: "mandatory" in a ? a.mandatory : false, sortOrder: i },
    });
  }

  const email = (process.env.SEED_ADMIN_EMAIL ?? "admin@example.com").trim().toLowerCase(); // logowanie porównuje małymi literami
  if (process.env.VERCEL === "1" && !process.env.SEED_ADMIN_PASSWORD) {
    // Domyślne hasło nie może trafić do internetu. Na produkcji to błąd; na podglądzie (Preview)
    // pomijamy tylko zakładanie konta – reszta danych startowych się wgrywa, a build przechodzi.
    if (process.env.VERCEL_ENV === "production") {
      throw new Error("Ustaw SEED_ADMIN_EMAIL i SEED_ADMIN_PASSWORD w ustawieniach projektu na Vercel (domyślne hasło nie może trafić do internetu).");
    }
    console.warn("UWAGA: brak SEED_ADMIN_PASSWORD dla tego środowiska – nie zakładam konta admina (dodaj zmienną także dla Preview).");
    return;
  }
  const password = (process.env.SEED_ADMIN_PASSWORD ?? "zmien-to-haslo").trim();
  // Hasło z SEED_ADMIN_PASSWORD nadpisuje hasło tego konta przy każdym wdrożeniu:
  // żeby zmienić hasło, wystarczy zmienić zmienną w Vercel i zrobić Redeploy.
  const passwordHash = await bcrypt.hash(password, 10);
  // Nowy SEED_ADMIN_EMAIL: zmieniamy adres domyślnego konta zamiast zakładać drugie.
  const DEFAULT_EMAIL = "admin@example.com";
  if (email !== DEFAULT_EMAIL && !(await prisma.adminUser.findUnique({ where: { email } }))) {
    const def = await prisma.adminUser.findUnique({ where: { email: DEFAULT_EMAIL } });
    if (def) {
      await prisma.adminUser.update({ where: { id: def.id }, data: { email } });
      console.log(`Zmieniono adres konta admina: ${DEFAULT_EMAIL} → ${email}`);
    }
  }
  await prisma.adminUser.upsert({
    where: { email },
    update: process.env.SEED_ADMIN_PASSWORD ? { passwordHash } : {},
    create: { email, name: "Właściciel", role: "OWNER", passwordHash },
  });
  const admins = await prisma.adminUser.findMany({ select: { email: true } });
  console.log(`Seed OK. Panel: /admin, login ${email}${process.env.SEED_ADMIN_PASSWORD ? " (hasło ustawione z SEED_ADMIN_PASSWORD)" : ""}. Konta admina w bazie: ${admins.map((a) => a.email).join(", ")}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
