import { describe, expect, it } from "vitest";
import { computeQuote, type AddonDef, type PeriodPrice } from "@/lib/domain/pricing";

const periods: PeriodPrice[] = [
  { code: "P2", name: "maj", start: "2027-05-03", end: "2027-06-03", pricePerNight: 14000 },
  { code: "P3", name: "Boże Ciało", start: "2027-06-03", end: "2027-06-07", pricePerNight: 27000 },
  { code: "P4", name: "czerwiec", start: "2027-06-07", end: "2027-06-19", pricePerNight: 18000 },
  { code: "P6", name: "wakacje", start: "2027-06-19", end: "2027-08-14", pricePerNight: 27000 },
];
const addons: AddonDef[] = [
  { id: "a1", code: "SPRZATANIE", name: "Sprzątanie końcowe", pricing: "PER_BOOKING", price: 15000, mandatory: true },
  { id: "a2", code: "PARKING", name: "Parking", pricing: "PER_NIGHT", price: 2200, mandatory: false },
  { id: "a3", code: "PONTON", name: "Ponton z silnikiem", pricing: "ON_REQUEST", price: null, mandatory: false },
];
const settings = { shortStayMaxNights: 4, shortStaySurchargePercent: 20, maxDiscountPercent: 10, advancePercent: 30 };
const noDiscount = { customerSeasons: 0, isSchoolStudent: false, daysBeforeStart: 10, multipleYachts: false };

describe("computeQuote", () => {
  it("tydzień w sezonie + obowiązkowe sprzątanie", () => {
    const q = computeQuote({ start: "2027-07-03", end: "2027-07-10", periods, addons, selectedAddons: [], discount: noDiscount, settings });
    expect(q.nights).toBe(7);
    expect(q.charter).toBe(7 * 27000);
    expect(q.total).toBe(7 * 27000 + 15000);
    expect(q.advance).toBe(Math.round((q.total * 0.3) / 100) * 100);
  });
  it("noce na granicy okresów liczone osobno", () => {
    const q = computeQuote({ start: "2027-06-01", end: "2027-06-05", periods, addons, selectedAddons: [], discount: noDiscount, settings });
    expect(q.charter).toBe(2 * 14000 + 2 * 27000);
    expect(q.nightsByPeriod.map((p) => p.code)).toEqual(["P2", "P3"]);
  });
  it("krótki czarter ma dopłatę", () => {
    const q = computeQuote({ start: "2027-05-10", end: "2027-05-13", periods, addons, selectedAddons: [], discount: noDiscount, settings });
    expect(q.surcharge).toBe(Math.round(3 * 14000 * 0.2));
  });
  it("rabaty się sumują do limitu 10%", () => {
    const q = computeQuote({
      start: "2027-06-19", end: "2027-07-03", periods, addons, selectedAddons: [],
      discount: { customerSeasons: 3, isSchoolStudent: false, daysBeforeStart: 200, multipleYachts: false }, settings,
    });
    expect(q.discountPercent).toBe(10);
    expect(q.discount).toBe(Math.round(14 * 27000 * 0.1));
  });
  it("kursant ma limit 15%", () => {
    const q = computeQuote({
      start: "2027-06-19", end: "2027-07-03", periods, addons, selectedAddons: [],
      discount: { customerSeasons: 3, isSchoolStudent: true, daysBeforeStart: 200, multipleYachts: false }, settings,
    });
    expect(q.discountPercent).toBe(15);
  });
  it("długi weekend: rabat max 5%", () => {
    const q = computeQuote({
      start: "2027-05-29", end: "2027-06-05", periods, addons, selectedAddons: [],
      discount: { customerSeasons: 3, isSchoolStudent: false, daysBeforeStart: 10, multipleYachts: false }, settings,
    });
    expect(q.discountPercent).toBe(5);
  });
  it("brak rabatów poniżej 7 dób", () => {
    const q = computeQuote({
      start: "2027-05-10", end: "2027-05-15", periods, addons, selectedAddons: [],
      discount: { customerSeasons: 5, isSchoolStudent: false, daysBeforeStart: 300, multipleYachts: false }, settings,
    });
    expect(q.discountPercent).toBe(0);
  });
  it("dodatki za dobę i na zapytanie", () => {
    const q = computeQuote({
      start: "2027-07-03", end: "2027-07-10", periods, addons,
      selectedAddons: [{ addonId: "a2" }, { addonId: "a3" }], discount: noDiscount, settings,
    });
    expect(q.addons.find((a) => a.code === "PARKING")?.total).toBe(7 * 2200);
    expect(q.addons.find((a) => a.code === "PONTON")?.onRequest).toBe(true);
    expect(q.total).toBe(7 * 27000 + 15000 + 7 * 2200);
  });
  it("brak ceny dla nocy rzuca błąd", () => {
    expect(() => computeQuote({ start: "2027-09-01", end: "2027-09-05", periods, addons, selectedAddons: [], discount: noDiscount, settings })).toThrow();
  });
});
