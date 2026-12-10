import type { Prisma } from "@prisma/client";
import { prisma } from "./db";

type Db = Prisma.TransactionClient | typeof prisma;
import { toISO, type ISODate } from "./domain/dates";
import type { SeasonRules } from "./domain/rules";
import type { PeriodPrice, PricingSettings } from "./domain/pricing";

export const SALES_YEAR = Number(process.env.SALES_YEAR ?? 2027);

export async function getSettings(year = SALES_YEAR, db: Db = prisma) {
  const s = await db.seasonSettings.findUnique({ where: { year } });
  if (!s) throw new Error(`Brak ustawień sezonu ${year}. Uruchom: npm run db:seed`);
  const rules: SeasonRules = {
    weeklyStart: toISO(s.weeklyStart),
    weeklyEnd: toISO(s.weeklyEnd),
    changeoverWeekday: s.changeoverWeekday,
    minNightsOffSeason: s.minNightsOffSeason,
  };
  const pricing: PricingSettings = {
    shortStayMaxNights: s.shortStayMaxNights,
    shortStaySurchargePercent: s.shortStaySurchargePercent,
    maxDiscountPercent: s.maxDiscountPercent,
    advancePercent: s.advancePercent,
  };
  return { raw: s, rules, pricing };
}

/** Ceny wszystkich typów: mapa yachtTypeId → okresy z ceną. */
export async function getPriceTable(year = SALES_YEAR, db: Db = prisma): Promise<Map<string, PeriodPrice[]>> {
  const rows = await db.typePrice.findMany({
    where: { period: { year } },
    include: { period: true },
    orderBy: { period: { startDate: "asc" } },
  });
  const m = new Map<string, PeriodPrice[]>();
  for (const r of rows) {
    const list = m.get(r.yachtTypeId) ?? [];
    list.push({ code: r.period.code, name: r.period.name, start: toISO(r.period.startDate), end: toISO(r.period.endDate), pricePerNight: r.pricePerNight });
    m.set(r.yachtTypeId, list);
  }
  return m;
}

export function dbDate(s: ISODate) {
  return new Date(s + "T00:00:00Z");
}
