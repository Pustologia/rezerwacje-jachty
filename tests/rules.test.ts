import { describe, expect, it } from "vitest";
import { seasonWeeks, validateStay, type SeasonRules } from "@/lib/domain/rules";

const r: SeasonRules = { weeklyStart: "2027-06-19", weeklyEnd: "2027-08-28", changeoverWeekday: 6, minNightsOffSeason: 3 };

describe("validateStay – sezon tygodniowy 2027", () => {
  it("przyjmuje tydzień sobota–sobota w sezonie", () => {
    expect(validateStay("2027-07-03", "2027-07-10", r)).toBeNull();
    expect(validateStay("2027-06-19", "2027-07-03", r)).toBeNull();
    expect(validateStay("2027-08-21", "2027-08-28", r)).toBeNull();
  });
  it("odrzuca środę–środę w sezonie", () => {
    expect(validateStay("2027-07-07", "2027-07-14", r)?.code).toBe("SEASON_WEEKS_ONLY");
  });
  it("odrzuca 3 doby w sezonie", () => {
    expect(validateStay("2027-07-03", "2027-07-06", r)?.code).toBe("SEASON_WEEKS_ONLY");
  });
  it("odrzuca termin zachodzący na sezon nie od soboty", () => {
    expect(validateStay("2027-06-16", "2027-06-23", r)?.code).toBe("SEASON_WEEKS_ONLY");
  });
  it("pozwala na przedłużenie przed sezonem (min. 3 doby) + tydzień", () => {
    expect(validateStay("2027-06-16", "2027-06-26", r)).toBeNull();
    expect(validateStay("2027-06-17", "2027-06-26", r)?.code).toBe("MIN_NIGHTS");
  });
  it("poza sezonem dowolne dni, minimum 3 doby", () => {
    expect(validateStay("2027-05-05", "2027-05-08", r)).toBeNull();
    expect(validateStay("2027-05-05", "2027-05-07", r)?.code).toBe("MIN_NIGHTS");
    expect(validateStay("2027-09-01", "2027-09-04", r)).toBeNull();
  });
  it("termin kończący się w dniu startu sezonu jest poza sezonem", () => {
    expect(validateStay("2027-06-15", "2027-06-19", r)).toBeNull();
  });
  it("odrzuca daty w przeszłości i odwrócone", () => {
    expect(validateStay("2027-05-10", "2027-05-05", r)?.code).toBe("INVALID_DATES");
    expect(validateStay("2026-05-01", "2026-05-05", r, "2026-12-09")?.code).toBe("IN_PAST");
  });
  it("lista tygodni sezonu", () => {
    const w = seasonWeeks(r);
    expect(w).toHaveLength(10);
    expect(w[0]).toEqual({ start: "2027-06-19", end: "2027-06-26" });
    expect(w.at(-1)).toEqual({ start: "2027-08-21", end: "2027-08-28" });
  });
});
