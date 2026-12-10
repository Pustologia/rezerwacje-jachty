import { diffDays, nights, type ISODate } from "./dates";

export interface PeriodPrice {
  code: string; // P0..P9
  name: string;
  start: ISODate; // pierwsza noc okresu
  end: ISODate; // pierwsza noc po okresie
  pricePerNight: number; // grosze
}

export interface AddonDef {
  id: string;
  code: string;
  name: string;
  pricing: "PER_BOOKING" | "PER_NIGHT" | "ON_REQUEST";
  price: number | null;
  mandatory: boolean;
}

export interface DiscountContext {
  /** Ile poprzednich sezonów klient pływał z nami. */
  customerSeasons: number;
  /** Kursant szkoły: wyższy limit rabatu. */
  isSchoolStudent: boolean;
  /** Ile dni przed startem składana jest rezerwacja. */
  daysBeforeStart: number;
  /** Dwa jachty naraz w tej samej rezerwacji / terminie. */
  multipleYachts: boolean;
  /** Rabat ręczny z panelu (np. studenci w maju i wrześniu), w %. */
  manualPercent?: number;
}

export interface PricingSettings {
  shortStayMaxNights: number;
  shortStaySurchargePercent: number;
  maxDiscountPercent: number;
  advancePercent: number;
}

export interface QuoteLine {
  label: string;
  amount: number; // grosze, rabat ujemny
  kind: "charter" | "surcharge" | "discount" | "addon" | "info";
}

export interface Quote {
  nights: number;
  charter: number; // suma nocy przed rabatem
  nightsByPeriod: { code: string; name: string; nights: number; pricePerNight: number }[];
  surcharge: number;
  discountPercent: number;
  discount: number;
  addons: { addonId: string; code: string; name: string; quantity: number; total: number; onRequest: boolean }[];
  total: number;
  advance: number; // zaliczka (placeholder %)
  lines: QuoteLine[];
}

/** Okresy, w których rabaty są ograniczone do 5% (długie weekendy). */
const LONG_WEEKEND_CODES = new Set(["P1", "P3"]);
const LONG_WEEKEND_CAP = 5;
const SCHOOL_CAP = 15;

export class PricingError extends Error {}

export function priceForNight(night: ISODate, periods: PeriodPrice[]): PeriodPrice {
  const p = periods.find((x) => night >= x.start && night < x.end);
  if (!p) throw new PricingError(`Brak ceny dla nocy ${night}`);
  return p;
}

/**
 * Rabaty wg cennika szatanek.pl (czartery min. 7 dób), sumowane z limitem.
 * Zwraca procent i listę opisów.
 */
export function discountFor(n: number, periodsUsed: string[], ctx: DiscountContext, s: PricingSettings) {
  const parts: { label: string; percent: number }[] = [];
  if (n >= 7) {
    if (ctx.customerSeasons >= 3) parts.push({ label: "Stały klient (3+ sezony)", percent: 10 });
    else if (ctx.customerSeasons >= 1) parts.push({ label: "Stały klient", percent: 5 });
    if (n >= 14) parts.push({ label: "Dwa tygodnie czarteru", percent: 5 });
    if (ctx.multipleYachts) parts.push({ label: "Dwa jachty jednocześnie", percent: 5 });
    if (ctx.daysBeforeStart >= 140) parts.push({ label: "Wczesna rezerwacja (20+ tygodni)", percent: 5 });
  }
  if (ctx.manualPercent) parts.push({ label: "Rabat indywidualny", percent: ctx.manualPercent });

  let cap = ctx.isSchoolStudent ? Math.max(SCHOOL_CAP, s.maxDiscountPercent) : s.maxDiscountPercent;
  if (periodsUsed.some((c) => LONG_WEEKEND_CODES.has(c))) cap = Math.min(cap, LONG_WEEKEND_CAP);
  const sum = parts.reduce((a, b) => a + b.percent, 0);
  return { percent: Math.min(sum, cap), parts, capped: sum > cap, cap };
}

export function computeQuote(args: {
  start: ISODate;
  end: ISODate;
  periods: PeriodPrice[];
  addons: AddonDef[];
  selectedAddons: { addonId: string; quantity?: number }[];
  discount: DiscountContext;
  settings: PricingSettings;
}): Quote {
  const { start, end, periods, settings } = args;
  const ns = nights(start, end);
  const n = diffDays(start, end);
  const byPeriod = new Map<string, { code: string; name: string; nights: number; pricePerNight: number }>();
  let charter = 0;
  for (const night of ns) {
    const p = priceForNight(night, periods);
    charter += p.pricePerNight;
    const e = byPeriod.get(p.code) ?? { code: p.code, name: p.name, nights: 0, pricePerNight: p.pricePerNight };
    e.nights++;
    byPeriod.set(p.code, e);
  }

  const lines: QuoteLine[] = [];
  for (const e of byPeriod.values()) {
    lines.push({ label: `${e.nights} × ${pln(e.pricePerNight)} (${e.name})`, amount: e.nights * e.pricePerNight, kind: "charter" });
  }

  let surcharge = 0;
  if (n <= settings.shortStayMaxNights && settings.shortStaySurchargePercent > 0) {
    surcharge = Math.round((charter * settings.shortStaySurchargePercent) / 100);
    lines.push({ label: `Dopłata za krótki czarter (do ${settings.shortStayMaxNights} dób) ${settings.shortStaySurchargePercent}%`, amount: surcharge, kind: "surcharge" });
  }

  const d = discountFor(n, [...byPeriod.keys()], args.discount, settings);
  const discount = Math.round(((charter + surcharge) * d.percent) / 100);
  if (d.percent > 0) {
    const label = d.parts.map((p) => `${p.label} ${p.percent}%`).join(" + ") + (d.capped ? ` (limit ${d.cap}%)` : "");
    lines.push({ label: `Rabat ${d.percent}%: ${label}`, amount: -discount, kind: "discount" });
  }

  const selected = new Map(args.selectedAddons.map((a) => [a.addonId, a.quantity ?? 1]));
  const addons: Quote["addons"] = [];
  for (const a of args.addons) {
    if (!a.mandatory && !selected.has(a.id)) continue;
    const qty = a.pricing === "PER_NIGHT" ? n : Math.max(1, selected.get(a.id) ?? 1);
    const onRequest = a.pricing === "ON_REQUEST" || a.price == null;
    const total = onRequest ? 0 : (a.price as number) * qty;
    addons.push({ addonId: a.id, code: a.code, name: a.name, quantity: qty, total, onRequest });
    lines.push({
      label: onRequest ? `${a.name} (cena do ustalenia)` : a.pricing === "PER_NIGHT" ? `${a.name} (${qty} × ${pln(a.price!)})` : a.name,
      amount: total,
      kind: onRequest ? "info" : "addon",
    });
  }

  const total = charter + surcharge - discount + addons.reduce((s, a) => s + a.total, 0);
  const advance = Math.round((total * settings.advancePercent) / 100 / 100) * 100; // zaokrąglone do pełnych zł
  return {
    nights: n,
    charter,
    nightsByPeriod: [...byPeriod.values()],
    surcharge,
    discountPercent: d.percent,
    discount,
    addons,
    total,
    advance,
    lines,
  };
}

export function pln(grosze: number): string {
  const zl = grosze / 100;
  return (
    new Intl.NumberFormat("pl-PL", { minimumFractionDigits: Number.isInteger(zl) ? 0 : 2, maximumFractionDigits: 2 }).format(zl) + " zł"
  );
}
