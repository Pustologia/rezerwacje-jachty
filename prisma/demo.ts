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
  if ((await prisma.booking.count()) > 0) return console.log("Baza ma już rezerwacje – pomijam.");
  const yachts = await prisma.yacht.findMany({ orderBy: { sortOrder: "asc" } });
  let n = 0;
  for (const [i, y] of yachts.entries()) {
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
  const y0 = yachts[3];
  await createBooking({ kind: "BLOCK", yachtId: y0.id, start: "2027-05-10", end: "2027-05-15", people: 0, actor: "demo", notes: "Wymiana takielunku", skipRules: true });
  for (const [k, start] of WEEKS.entries()) {
    for (let i = 0; i < 12 - k; i++) {
      await prisma.searchLog.create({ data: { startDate: new Date(start), endDate: new Date(plus7(start)), people: 4 + (i % 4), results: i % 5 === 0 ? 0 : 6 } });
    }
  }
  console.log(`Demo: ${n} rezerwacji`);
}

main().finally(() => prisma.$disconnect());
