/**
 * Stan płatności rezerwacji dla panelu: ile zaliczki, do kiedy, ile już wpłacono, co dalej.
 *
 * ZAŁOŻENIA ROBOCZE (do ustalenia z Maciejem na końcu, razem z zasadami zaliczki i rezygnacji):
 *  - zaliczka = SeasonSettings.advancePercent (dziś 30%),
 *  - termin zaliczki = koniec opcji (SeasonSettings.optionHoldHours, dziś 48 h od rezerwacji);
 *    bez wpłaty opcja wygasa i jacht wraca do puli,
 *  - dopłata = SeasonSettings.balanceDueDays dni przed rejsem (dziś 30).
 */
import { addDays, type ISODate } from "./dates";

export interface MoneyInput {
  status: "OPTION" | "CONFIRMED" | "PAID" | "CANCELLED" | "EXPIRED";
  totalPrice: number; // grosze
  advance: number; // grosze, z wyceny
  paid: number; // grosze, suma wpłat (bez kaucji)
  optionExpiresAt: Date | null;
  startDate: ISODate;
}

export type NextStep =
  | { kind: "advance"; amount: number; due: Date; hoursLeft: number; overdue: boolean }
  | { kind: "balance"; amount: number; dueDay: ISODate; daysLeft: number; overdue: boolean }
  | { kind: "none" };

export function nextPayment(b: MoneyInput, now: number, today: ISODate, balanceDueDays: number): NextStep {
  if (b.status === "OPTION" && b.optionExpiresAt) {
    const hoursLeft = Math.floor((b.optionExpiresAt.getTime() - now) / 3600_000);
    return { kind: "advance", amount: Math.max(0, b.advance - b.paid), due: b.optionExpiresAt, hoursLeft, overdue: hoursLeft < 0 };
  }
  if (b.status === "CONFIRMED" && b.paid < b.totalPrice) {
    const dueDay = addDays(b.startDate, -balanceDueDays);
    const daysLeft = Math.round((Date.parse(dueDay) - Date.parse(today)) / 86400_000);
    return { kind: "balance", amount: b.totalPrice - b.paid, dueDay, daysLeft, overdue: daysLeft < 0 };
  }
  return { kind: "none" };
}

const fmtDue = new Intl.DateTimeFormat("pl-PL", { weekday: "short", day: "numeric", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Warsaw" });

/** „śr., 16.12, 14:00” w czasie polskim. */
export const formatDue = (d: Date) => fmtDue.format(d);

/** „zostało 30 h” / „zostały 3 dni” / „po terminie”. */
export function hoursLeftLabel(h: number) {
  if (h < 0) return "po terminie";
  if (h < 48) return `zostało ${h} h`;
  return `zostało ${Math.floor(h / 24)} dni`;
}
