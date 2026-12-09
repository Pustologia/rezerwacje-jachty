import { addDays, diffDays, isISODate, weekday, type ISODate } from "./dates";

export interface SeasonRules {
  weeklyStart: ISODate; // pierwsza sobota sezonu tygodniowego (np. 2027-06-19)
  weeklyEnd: ISODate; // ostatni dzień zwrotu w sezonie (np. 2027-08-28)
  changeoverWeekday: number; // 6 = sobota
  minNightsOffSeason: number; // np. 3
}

export type RuleError =
  | { code: "INVALID_DATES"; message: string }
  | { code: "IN_PAST"; message: string }
  | { code: "MIN_NIGHTS"; message: string }
  | { code: "SEASON_WEEKS_ONLY"; message: string };

const WEEKDAY_NAME = ["niedziela", "poniedziałek", "wtorek", "środa", "czwartek", "piątek", "sobota"];

/** Czy noc (data) leży w sezonie tygodniowym. */
export function isSeasonNight(night: ISODate, r: SeasonRules): boolean {
  return night >= r.weeklyStart && night < r.weeklyEnd;
}

/**
 * Sprawdza termin wg zasad:
 *  - w sezonie tygodniowym tylko pełne tygodnie od soboty do soboty,
 *  - termin, który choć jedną nocą wchodzi w sezon, musi zaczynać i kończyć się w dniu wymiany
 *    (albo kończyć się dokładnie na początku sezonu / zaczynać na jego końcu),
 *  - poza sezonem dowolne dni, minimum N dób.
 */
export function validateStay(start: ISODate, end: ISODate, r: SeasonRules, today?: ISODate): RuleError | null {
  if (!isISODate(start) || !isISODate(end) || end <= start) {
    return { code: "INVALID_DATES", message: "Wybierz poprawny termin: dzień przyjazdu i dzień zwrotu." };
  }
  if (today && start < today) {
    return { code: "IN_PAST", message: "Termin nie może zaczynać się w przeszłości." };
  }
  const n = diffDays(start, end);
  const touchesSeason = start < r.weeklyEnd && r.weeklyStart < end;

  if (touchesSeason) {
    const day = WEEKDAY_NAME[r.changeoverWeekday];
    // Część w sezonie musi być wielokrotnością tygodnia, od dnia wymiany do dnia wymiany.
    const segStart = start > r.weeklyStart ? start : r.weeklyStart;
    const segEnd = end < r.weeklyEnd ? end : r.weeklyEnd;
    if (weekday(segStart) !== r.changeoverWeekday || weekday(segEnd) !== r.changeoverWeekday || diffDays(segStart, segEnd) % 7 !== 0) {
      return {
        code: "SEASON_WEEKS_ONLY",
        message: `Od ${fmt(r.weeklyStart)} do ${fmt(r.weeklyEnd)} czarter tylko na pełne tygodnie: ${day}–${day}.`,
      };
    }
    // Część poza sezonem (np. przedłużenie przed sezonem) też musi spełniać minimum.
    const before = diffDays(start, segStart);
    const after = diffDays(segEnd, end);
    if ((before > 0 && before < r.minNightsOffSeason) || (after > 0 && after < r.minNightsOffSeason)) {
      return { code: "MIN_NIGHTS", message: `Poza sezonem minimum ${r.minNightsOffSeason} doby.` };
    }
    return null;
  }

  if (n < r.minNightsOffSeason) {
    return { code: "MIN_NIGHTS", message: `Poza sezonem minimum ${r.minNightsOffSeason} doby.` };
  }
  return null;
}

/** Soboty startowe tygodni w sezonie (do wyboru w formularzu). */
export function seasonWeeks(r: SeasonRules): { start: ISODate; end: ISODate }[] {
  const out: { start: ISODate; end: ISODate }[] = [];
  for (let s = r.weeklyStart; addDays(s, 7) <= r.weeklyEnd; s = addDays(s, 7)) out.push({ start: s, end: addDays(s, 7) });
  return out;
}

function fmt(s: ISODate) {
  const [, m, d] = s.split("-");
  return `${d}.${m}`;
}
