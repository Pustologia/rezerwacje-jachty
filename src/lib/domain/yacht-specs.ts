/**
 * Jednolity opis typu jachtu: te same parametry i te same sekcje dla każdego modelu,
 * żeby strony jachtów dało się porównywać 1:1.
 */

export interface YachtSpecs {
  closedCabins: number; // zamykane kabiny
  engine: string; // np. "zaburtowy Tohatsu 6 KM"
  lengthM: number;
  beamM: number;
  draftMinM: number;
  draftMaxM: number;
  cabinHeightM: number;
  sailAreaM2: number;
  keel: string; // typ miecza
  rudder: string; // typ steru
  steering: string; // rumpel / koło sterowe
}

export interface YachtSection {
  title: string;
  text: string;
}

/** Kolejność sekcji opisu – każdy model ma dokładnie te trzy. */
export const SECTION_TITLES = ["Na wodzie", "Kokpit i pokład", "Wnętrze"] as const;

const m = (v: number) => `${v.toLocaleString("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`;

/** Tabela parametrów w stałej kolejności (osoby i koje na górze – to kluczowy filtr). */
export function specRows(t: { maxPeople: number; berths: string; yearLabel: string }, s: YachtSpecs): [string, string][] {
  return [
    ["Liczba osób", `do ${t.maxPeople}`],
    ["Układ koi", t.berths],
    ["Zamykane kabiny", s.closedCabins ? String(s.closedCabins) : "brak (kabiny otwarte)"],
    ["Rok produkcji", t.yearLabel],
    ["Długość całkowita", m(s.lengthM)],
    ["Szerokość", m(s.beamM)],
    ["Zanurzenie", `${m(s.draftMinM)} – ${m(s.draftMaxM)}`],
    ["Wysokość w kabinie", m(s.cabinHeightM)],
    ["Powierzchnia żagli", `${s.sailAreaM2} m²`],
    ["Silnik", s.engine],
    ["Sterowanie", s.steering],
    ["Miecz", s.keel],
    ["Ster", s.rudder],
  ];
}

export function parseSpecs(v: unknown): YachtSpecs | null {
  return v && typeof v === "object" && "lengthM" in v ? (v as YachtSpecs) : null;
}

export function parseSections(v: unknown): YachtSection[] {
  return Array.isArray(v) ? (v.filter((x) => x && typeof x.title === "string" && typeof x.text === "string") as YachtSection[]) : [];
}

/** Polska odmiana liczebnika: plural(5, "jacht", "jachty", "jachtów"). */
export function plural(n: number, one: string, few: string, many: string) {
  if (n === 1) return one;
  const d = n % 10;
  const t = n % 100;
  return d >= 2 && d <= 4 && (t < 12 || t > 14) ? few : many;
}
