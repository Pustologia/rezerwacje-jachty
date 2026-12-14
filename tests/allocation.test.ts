import { describe, expect, it } from "vitest";
import { rankUnits } from "@/lib/domain/allocation";
import { plural } from "@/lib/domain/yacht-specs";

describe("przydział egzemplarza (dopasuj ciasno)", () => {
  it("wybiera jacht, do którego rezerwacja przylega", () => {
    const units = [
      { id: "a", ranges: [] },
      { id: "b", ranges: [{ start: "2027-05-01", end: "2027-05-05" }] },
      { id: "c", ranges: [{ start: "2027-05-01", end: "2027-05-07" }] },
    ];
    expect(rankUnits(units, "2027-05-07", "2027-05-10")).toEqual(["c", "b", "a"]);
  });

  it("przy remisie zostawia kolejność floty", () => {
    expect(rankUnits([{ id: "x", ranges: [] }, { id: "y", ranges: [] }], "2027-09-01", "2027-09-04")).toEqual(["x", "y"]);
  });

  it("liczy luki z obu stron", () => {
    const units = [
      { id: "przed", ranges: [{ start: "2027-04-20", end: "2027-05-01" }] },
      { id: "obie", ranges: [{ start: "2027-04-20", end: "2027-05-01" }, { start: "2027-05-04", end: "2027-05-10" }] },
    ];
    expect(rankUnits(units, "2027-05-01", "2027-05-04")[0]).toBe("obie");
  });
});

describe("odmiana", () => {
  it.each([[1, "jacht"], [2, "jachty"], [4, "jachty"], [5, "jachtów"], [12, "jachtów"], [22, "jachty"], [25, "jachtów"]])("%i", (n, w) => {
    expect(plural(n, "jacht", "jachty", "jachtów")).toBe(w);
  });
});
