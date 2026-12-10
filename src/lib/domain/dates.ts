// Daty czarteru jako napisy "YYYY-MM-DD" (bez stref czasowych).
export type ISODate = string;

const RE = /^\d{4}-\d{2}-\d{2}$/;

export function isISODate(s: unknown): s is ISODate {
  if (typeof s !== "string" || !RE.test(s)) return false;
  const d = new Date(s + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && toISO(d) === s;
}

export function toDate(s: ISODate): Date {
  return new Date(s + "T00:00:00Z");
}

export function toISO(d: Date): ISODate {
  return d.toISOString().slice(0, 10);
}

export function addDays(s: ISODate, n: number): ISODate {
  const d = toDate(s);
  d.setUTCDate(d.getUTCDate() + n);
  return toISO(d);
}

export function diffDays(from: ISODate, to: ISODate): number {
  return Math.round((toDate(to).getTime() - toDate(from).getTime()) / 86_400_000);
}

/** 0 = niedziela … 6 = sobota */
export function weekday(s: ISODate): number {
  return toDate(s).getUTCDay();
}

/** Noce czarteru: od startu do dnia przed zwrotem. */
export function nights(start: ISODate, end: ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let d = start; d < end; d = addDays(d, 1)) out.push(d);
  return out;
}

export function rangesOverlap(aStart: ISODate, aEnd: ISODate, bStart: ISODate, bEnd: ISODate): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function todayISO(now = new Date()): ISODate {
  // Dzień w strefie Europe/Warsaw.
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Warsaw" }).format(now);
}

const MONTHS = ["stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca", "lipca", "sierpnia", "września", "października", "listopada", "grudnia"];
const MONTHS_NOM = ["Styczeń", "Luty", "Marzec", "Kwiecień", "Maj", "Czerwiec", "Lipiec", "Sierpień", "Wrzesień", "Październik", "Listopad", "Grudzień"];
const WD = ["nd", "pn", "wt", "śr", "cz", "pt", "sb"];

export function formatPL(s: ISODate, withYear = true): string {
  const d = toDate(s);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}${withYear ? " " + d.getUTCFullYear() : ""}`;
}

export function formatShort(s: ISODate): string {
  const [, m, d] = s.split("-");
  return `${d}.${m}`;
}

export function monthName(month0: number): string {
  return MONTHS_NOM[month0];
}

export function weekdayShort(s: ISODate): string {
  return WD[weekday(s)];
}

/** Bieżący czas (ms). Wydzielone, żeby komponenty serwerowe nie wołały Date.now() wprost. */
export const nowMs = () => Date.now();
