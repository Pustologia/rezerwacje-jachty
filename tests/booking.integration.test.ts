/**
 * Testy na prawdziwej bazie PostgreSQL (ograniczenie EXCLUDE).
 * Uruchom: TEST_DATABASE_URL=postgresql://.../jachty_test npm test
 * (baza po `prisma migrate deploy` i `prisma db seed`). Bez zmiennej – pomijane.
 */
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;

describe.skipIf(!url)("rezerwacje na bazie", async () => {
  const { prisma } = await import("@/lib/db");
  const { createBooking, updateBooking, expireOptions, BookingError } = await import("@/lib/bookings");
  const customer = (n: number) => ({ email: `test${n}@example.com`, firstName: "Jan", lastName: `Test${n}`, phone: "600000000" });
  let single: string; // typ z 1 egzemplarzem
  let double: string; // typ z 2 egzemplarzami

  beforeAll(async () => {
    const types = await prisma.yachtType.findMany({ include: { _count: { select: { yachts: true } } } });
    single = types.find((t) => t._count.yachts === 1)!.id;
    double = types.find((t) => t._count.yachts === 2)!.id;
  });
  beforeEach(async () => {
    await prisma.booking.deleteMany({});
    await prisma.customer.deleteMany({ where: { email: { startsWith: "test" } } });
  });

  it("10 równoczesnych rezerwacji ostatniego jachtu: jedna przechodzi, druga dostaje komunikat", async () => {
    const r = await Promise.allSettled(
      Array.from({ length: 10 }, (_, i) => i + 1).map((n) => createBooking({ yachtTypeId: single, start: "2027-07-03", end: "2027-07-10", people: 4, customer: customer(n), actor: "test" })),
    );
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    for (const x of r.filter((x) => x.status === "rejected")) expect((x as PromiseRejectedResult).reason).toBeInstanceOf(BookingError);
    expect(await prisma.booking.count()).toBe(1);
  });

  it("typ z dwoma egzemplarzami przyjmuje dwie rezerwacje, trzecią odrzuca", async () => {
    const r = await Promise.allSettled(
      [1, 2, 3].map((n) => createBooking({ yachtTypeId: double, start: "2027-07-03", end: "2027-07-10", people: 4, customer: customer(n), actor: "test" })),
    );
    const ok = r.filter((x) => x.status === "fulfilled") as PromiseFulfilledResult<{ yachtId: string }>[];
    expect(ok).toHaveLength(2);
    expect(new Set(ok.map((x) => x.value.yachtId)).size).toBe(2);
  });

  it("baza sama blokuje nakładający się wpis (nawet z pominięciem aplikacji)", async () => {
    const b = await createBooking({ yachtTypeId: single, start: "2027-07-03", end: "2027-07-10", people: 2, customer: customer(1), actor: "test" });
    await expect(
      prisma.booking.create({
        data: { number: "X", yachtId: b.yachtId, startDate: new Date("2027-07-09"), endDate: new Date("2027-07-12"), accessToken: "x", status: "CONFIRMED" },
      }),
    ).rejects.toThrow();
  });

  it("dzień zwrotu jest wolny dla kolejnego czarteru", async () => {
    await createBooking({ yachtTypeId: single, start: "2027-07-03", end: "2027-07-10", people: 2, customer: customer(1), actor: "test" });
    await expect(createBooking({ yachtTypeId: single, start: "2027-07-10", end: "2027-07-17", people: 2, customer: customer(2), actor: "test" })).resolves.toBeTruthy();
  });

  it("wygasła opcja zwalnia termin", async () => {
    const b = await createBooking({ yachtTypeId: single, start: "2027-07-03", end: "2027-07-10", people: 2, customer: customer(1), actor: "test" });
    await prisma.booking.update({ where: { id: b.id }, data: { optionExpiresAt: new Date(Date.now() - 1000) } });
    expect(await expireOptions()).toBe(1);
    await expect(createBooking({ yachtTypeId: single, start: "2027-07-03", end: "2027-07-10", people: 2, customer: customer(2), actor: "test" })).resolves.toBeTruthy();
  });

  it("reguła sobota–sobota w sezonie jest egzekwowana po stronie serwera", async () => {
    await expect(createBooking({ yachtTypeId: single, start: "2027-07-07", end: "2027-07-14", people: 2, customer: customer(1), actor: "test" })).rejects.toThrow(/pełne tygodnie/);
  });

  it("panel nie przeniesie rezerwacji na zajęty jacht", async () => {
    const a = await createBooking({ yachtTypeId: double, start: "2027-07-03", end: "2027-07-10", people: 2, customer: customer(1), actor: "test" });
    const b = await createBooking({ yachtTypeId: double, start: "2027-07-03", end: "2027-07-10", people: 2, customer: customer(2), actor: "test" });
    await expect(updateBooking(b.id, { yachtId: a.yachtId }, "test")).rejects.toThrow(/Kolizja|zajęty/);
    const moved = await updateBooking(b.id, { start: "2027-07-10", end: "2027-07-17", yachtId: a.yachtId }, "test");
    expect(moved.changes.length).toBeGreaterThan(0);
  });

  it("drugi rok z rzędu: rabat stałego klienta", async () => {
    const c = await prisma.customer.create({ data: { ...customer(9), previousSeasons: 1 } });
    const b = await createBooking({ yachtTypeId: single, start: "2027-07-03", end: "2027-07-10", people: 2, customer: { ...customer(9) }, actor: "test" });
    expect(b.customerId).toBe(c.id);
    expect((b.priceBreakdown as { discountPercent: number }).discountPercent).toBeGreaterThanOrEqual(5);
  });
});
