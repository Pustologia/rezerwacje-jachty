import { describe, expect, it } from "vitest";
import { hoursLeftLabel, nextPayment } from "@/lib/domain/booking-money";

const now = Date.parse("2026-12-14T10:00:00Z");
const base = { totalPrice: 300000, advance: 90000, paid: 0, startDate: "2027-07-03" };

describe("następna płatność", () => {
  it("opcja: zaliczka do końca opcji", () => {
    const r = nextPayment({ ...base, status: "OPTION", optionExpiresAt: new Date("2026-12-16T10:00:00Z") }, now, "2026-12-14", 30);
    expect(r).toMatchObject({ kind: "advance", amount: 90000, hoursLeft: 48, overdue: false });
  });
  it("potwierdzona: dopłata 30 dni przed rejsem", () => {
    const r = nextPayment({ ...base, paid: 90000, status: "CONFIRMED", optionExpiresAt: null }, now, "2026-12-14", 30);
    expect(r).toMatchObject({ kind: "balance", amount: 210000, dueDay: "2027-06-03", overdue: false });
  });
  it("opłacona: nic", () => {
    expect(nextPayment({ ...base, paid: 300000, status: "PAID", optionExpiresAt: null }, now, "2026-12-14", 30).kind).toBe("none");
  });
  it("etykieta czasu", () => {
    expect(hoursLeftLabel(5)).toBe("zostało 5 h");
    expect(hoursLeftLabel(72)).toBe("zostało 3 dni");
    expect(hoursLeftLabel(-1)).toBe("po terminie");
  });
});
