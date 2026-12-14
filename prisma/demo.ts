/**
 * Przykładowe rezerwacje do pokazania kalendarza i raportów (NIE uruchamiać na produkcji).
 * npm run db:demo
 */
import { prisma } from "../src/lib/db";
import { createBooking } from "../src/lib/bookings";
import { markPaymentPaid } from "../src/lib/payments";

const PEOPLE = [
  ["Anna", "Kowalska"], ["Piotr", "Nowak"], ["Marta", "Wiśniewska"], ["Tomasz", "Wójcik"], ["Kasia", "Kamińska"],
  ["Michał", "Lewandowski"], ["Ola", "Zielińska"], ["Paweł", "Szymański"], ["Ewa", "Woźniak"], ["Jakub", "Dąbrowski"],
];
const WEEKS = ["2027-06-19", "2027-06-26", "2027-07-03", "2027-07-10", "2027-07-17", "2027-07-24", "2027-07-31", "2027-08-07", "2027-08-14", "2027-08-21"];
const plus7 = (s: string) => new Date(new Date(s + "T00:00:00Z").getTime() + 7 * 86400000).toISOString().slice(0, 10);

async function main() {
  // Bezpiecznik: jeśli w bazie jest choć jedna prawdziwa rezerwacja (nie z tego skryptu), nic nie ruszamy.
  const real = await prisma.booking.count({ where: { events: { none: { actor: "demo", type: "created" } } } });
  if (real > 0) return console.log("Baza ma prawdziwe rezerwacje – pomijam dane demo.");
  // Po zmianie floty: usuń stare rezerwacje demo z wyłączonych jachtów (tylko te utworzone przez ten skrypt).
  const stale = await prisma.booking.deleteMany({ where: { yacht: { active: false }, events: { some: { actor: "demo", type: "created" } } } });
  if (stale.count) console.log(`Usunięto ${stale.count} starych rezerwacji demo.`);
  // Rezerwacje demo dostają tylko jachty bez żadnych rezerwacji (np. nowe egzemplarze), więc skrypt można puszczać wielokrotnie.
  const all = await prisma.yacht.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, include: { _count: { select: { bookings: true } } } });
  const yachts = all.filter((y) => y._count.bookings === 0);
  if (!yachts.length) return console.log("Wszystkie jachty mają już rezerwacje – pomijam.");
  const firstRun = yachts.length === all.length;
  let n = 0;
  for (const y of yachts) {
    const i = all.indexOf(y);
    for (const [w, start] of WEEKS.entries()) {
      if ((i * 7 + w * 3) % 5 > 2) continue; // ok. 60% obłożenia
      const [firstName, lastName] = PEOPLE[n++ % PEOPLE.length];
      const b = await createBooking({
        yachtId: y.id, start, end: plus7(start), people: 4, actor: "demo", source: n % 3 ? "online" : "telefon", skipRules: true,
        customer: { firstName, lastName, email: `${lastName.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "")}${n % 10}@example.com`, phone: `60${String(1000000 + n * 7919).slice(0, 7)}` },
      });
      const q = b.priceBreakdown as { advance: number };
      if (n % 4 === 0) continue; // zostaje opcją
      await markPaymentPaid(b.id, "ADVANCE", q.advance, "demo");
      if (n % 3 === 0) await markPaymentPaid(b.id, "BALANCE", b.totalPrice - q.advance, "demo");
    }
  }
  if (!firstRun) return console.log(`Demo: ${n} rezerwacji`);
  const y0 = all[3];
  await createBooking({ kind: "BLOCK", yachtId: y0.id, start: "2027-05-10", end: "2027-05-15", people: 0, actor: "demo", notes: "Wymiana takielunku", skipRules: true });
  for (const [k, start] of WEEKS.entries()) {
    for (let i = 0; i < 12 - k; i++) {
      await prisma.searchLog.create({ data: { startDate: new Date(start), endDate: new Date(plus7(start)), people: 4 + (i % 4), results: i % 5 === 0 ? 0 : 6 } });
    }
  }
  console.log(`Demo: ${n} rezerwacji`);
}

main().finally(() => prisma.$disconnect());
