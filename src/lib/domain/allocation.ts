import { diffDays, type ISODate } from "./dates";

export interface UnitSchedule {
  id: string;
  ranges: { start: ISODate; end: ISODate }[]; // zajęte noce [start, end)
}

const CAP = 28; // dalej niż 4 tygodnie = „brak sąsiada”

/**
 * Kolejność egzemplarzy do przydzielenia rezerwacji (najlepszy pierwszy).
 * Zasada „dopasuj ciasno”: wybieramy jacht, na którym nowa rezerwacja najlepiej przylega
 * do istniejących (najmniejsze luki przed i po). Dzięki temu wolne terminy zostają
 * w dłuższych blokach na innych egzemplarzach, a nie rozsiane po całej flocie
 * w kawałkach krótszych niż minimum dób.
 * Zakłada, że wszystkie podane egzemplarze są wolne w [start, end).
 */
export function rankUnits(units: UnitSchedule[], start: ISODate, end: ISODate): string[] {
  const score = (u: UnitSchedule) => {
    let before = CAP;
    let after = CAP;
    for (const r of u.ranges) {
      if (r.end <= start) before = Math.min(before, diffDays(r.end, start));
      if (r.start >= end) after = Math.min(after, diffDays(end, r.start));
    }
    return before + after;
  };
  return units
    .map((u, i) => ({ id: u.id, s: score(u), i }))
    .sort((a, b) => a.s - b.s || a.i - b.i)
    .map((x) => x.id);
}
