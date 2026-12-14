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
  let single: string; // typ testowy z 1 egzemplarzem
  let double: string; // typ testowy z 2 egzemplarzami
  let antila30: string; // typ z floty: 4 egzemplarze

  /** Typ testowy (niewidoczny online) z cennikiem skopiowanym z Antili 24.4 i N egzemplarzami. */
  async function testType(slug: string, units: number) {
    const src = await prisma.yachtType.findUniqueOrThrow({ where: { slug: "antila-24-4-vip-2017-2019" }, include: { prices: true } });
    await prisma.yacht.deleteMany({ where: { yachtType: { slug } } });
    await prisma.yachtType.deleteMany({ where: { slug } });
    const t = await prisma.yachtType.create({
      data: {
        slug, model: slug, yearLabel: "test", berths: "6+2", maxPeople: 8, depositAmount: 100000, features: [], bookableOnline: false,
        prices: { create: src.prices.map((p) => ({ periodId: p.periodId, pricePerNight: p.pricePerNight })) },
        yachts: { create: Array.from({ length: units }, (_, i) => ({ name: `${slug} ${i + 1}`, sortOrder: 9000 + i })) },
      },
    });
    return t.id;
  }

  beforeAll(async () => {
    await prisma.booking.deleteMany({});
    single = await testType("test-single", 1);
    double = await testType("test-double", 2);
    antila30 = (await prisma.yachtType.findUniqueOrThrow({ where: { slug: "antila-30-vip-2020-2021" } })).id;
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

  it("Antila 30 (4 egzemplarze): 6 równoczesnych rezerwacji tygodnia – przechodzą 4, każda na innym jachcie", async () => {
    const r = await Promise.allSettled(
      [1, 2, 3, 4, 5, 6].map((n) => createBooking({ yachtTypeId: antila30, start: "2027-07-03", end: "2027-07-10", people: 8, customer: customer(n), actor: "test" })),
    );
    const ok = r.filter((x) => x.status === "fulfilled") as PromiseFulfilledResult<{ yachtId: string }>[];
    expect(ok).toHaveLength(4);
    expect(new Set(ok.map((x) => x.value.yachtId)).size).toBe(4);
  });

  it("kolejny tydzień trafia na ten sam jacht (wolne tygodnie zostają w całości na innych)", async () => {
    const a = await createBooking({ yachtTypeId: antila30, start: "2027-07-03", end: "2027-07-10", people: 8, customer: customer(1), actor: "test" });
    const other = await prisma.yacht.findFirstOrThrow({ where: { yachtTypeId: antila30, id: { not: a.yachtId } } });
    await createBooking({ yachtId: other.id, start: "2027-07-24", end: "2027-07-31", people: 8, customer: customer(2), actor: "test" });
    const b = await createBooking({ yachtTypeId: antila30, start: "2027-07-10", end: "2027-07-17", people: 8, customer: customer(3), actor: "test" });
    expect(b.yachtId).toBe(a.yachtId);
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
