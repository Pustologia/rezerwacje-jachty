/**
 * Dane startowe: flota i cennik z szatanek.pl/czartery/cennik-czarterow (stan 8.12.2026),
 * okresy przesunięte na kalendarz 2027 (granice w sezonie na soboty).
 * Uwaga: liczba egzemplarzy każdego wariantu, długości i kaucje to ZAŁOŻENIA do potwierdzenia.
 */
import { PrismaClient, type SizeClass, type YachtCategory } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const d = (s: string) => new Date(s + "T00:00:00Z");

const PERIODS_2027 = [
  { code: "P0", name: "do 30.04", start: "2027-01-01", end: "2027-04-30" },
  { code: "P1", name: "majówka", start: "2027-04-30", end: "2027-05-03" },
  { code: "P2", name: "maj", start: "2027-05-03", end: "2027-06-03" },
  { code: "P3", name: "Boże Ciało", start: "2027-06-03", end: "2027-06-07" },
  { code: "P4", name: "czerwiec", start: "2027-06-07", end: "2027-06-19" },
  { code: "P5", name: "początek wakacji", start: "2027-06-19", end: "2027-06-26" },
  { code: "P6", name: "wakacje", start: "2027-06-26", end: "2027-08-14" },
  { code: "P7", name: "druga połowa sierpnia", start: "2027-08-14", end: "2027-08-28" },
  { code: "P8", name: "wrzesień", start: "2027-08-28", end: "2027-09-27" },
  { code: "P9", name: "jesień", start: "2027-09-27", end: "2028-01-01" },
];

type T = {
  model: string; years: string; berths: string; maxPeople: number; prices: number[];
  category?: YachtCategory; size?: SizeClass; deposit?: number; license?: boolean; online?: boolean; features?: string[];
};

// Ceny w zł za dobę, kolejno P0..P9.
const FLEET: T[] = [
  { model: "Corvette 600", years: "2011", berths: "5", maxPeople: 5, prices: [140, 270, 140, 270, 180, 220, 270, 220, 140, 120] },
  { model: "Sasanka 660 Supernova", years: "2006–2008", berths: "6", maxPeople: 6, prices: [140, 270, 140, 270, 180, 220, 270, 220, 140, 120] },
  { model: "Sasanka 660 Supernova", years: "2011", berths: "6", maxPeople: 6, prices: [160, 300, 160, 300, 210, 260, 300, 260, 170, 140] },
  { model: "Sasanka 660 Supernova", years: "2013", berths: "6", maxPeople: 6, prices: [180, 320, 180, 320, 220, 280, 320, 280, 190, 160] },
  { model: "Sasanka 660 Supernova", years: "2015", berths: "5", maxPeople: 5, prices: [190, 330, 190, 330, 230, 290, 330, 290, 200, 170] },
  { model: "Antila 24", years: "2009–2012", berths: "6+2", maxPeople: 8, prices: [210, 350, 210, 350, 250, 310, 350, 310, 210, 190] },
  { model: "Antila 24 VIP", years: "2013–2015", berths: "6+2", maxPeople: 8, prices: [250, 390, 250, 390, 290, 350, 390, 350, 260, 220], features: ["ogrzewanie", "lodówka"] },
  { model: "Antila 24.4 VIP", years: "2017–2019", berths: "6+2", maxPeople: 8, prices: [310, 440, 310, 440, 330, 400, 440, 400, 330, 300], features: ["ogrzewanie", "lodówka"] },
  { model: "Antila 24.4 VIP", years: "2020–2021", berths: "6+2", maxPeople: 8, prices: [340, 480, 340, 480, 360, 440, 480, 440, 360, 330], features: ["ogrzewanie", "lodówka"] },
  { model: "Antila 24.4 VIP", years: "2022–2024", berths: "6+2", maxPeople: 8, prices: [360, 500, 360, 500, 390, 470, 500, 470, 390, 350], features: ["ogrzewanie", "lodówka"] },
  { model: "Antila 26", years: "2008–2010", berths: "6+2", maxPeople: 8, prices: [210, 350, 210, 350, 260, 310, 350, 320, 210, 190] },
  { model: "Antila 26 CC VIP", years: "2014", berths: "6+2", maxPeople: 8, prices: [350, 490, 350, 490, 400, 440, 490, 430, 360, 290], features: ["ogrzewanie", "lodówka"] },
  { model: "Antila 26 CC VIP", years: "2020", berths: "6+2", maxPeople: 8, prices: [380, 520, 390, 530, 450, 490, 530, 490, 400, 330], features: ["ogrzewanie", "lodówka"] },
  { model: "Antila 26.2 VIP", years: "2024, 2026", berths: "6+2", maxPeople: 8, prices: [420, 550, 430, 570, 480, 510, 580, 510, 440, 360], features: ["ogrzewanie", "lodówka"], deposit: 1500 },
  { model: "Antila 27 VIP", years: "2013–2015", berths: "8+2", maxPeople: 10, prices: [380, 510, 390, 530, 450, 490, 530, 490, 400, 330], features: ["ogrzewanie", "lodówka"], deposit: 1500 },
  { model: "Antila 27 VIP", years: "2017–2019", berths: "8+2", maxPeople: 10, prices: [420, 550, 430, 570, 480, 510, 570, 510, 440, 360], features: ["ogrzewanie", "lodówka"], deposit: 1500 },
  { model: "Antila 27 VIP", years: "2021–2022", berths: "8+2", maxPeople: 10, prices: [470, 590, 470, 620, 520, 570, 620, 570, 490, 390], features: ["ogrzewanie", "lodówka"], deposit: 1500 },
  { model: "Antila 28.2 VIP", years: "2023, 2025", berths: "8+2", maxPeople: 10, prices: [530, 700, 560, 800, 630, 700, 800, 760, 640, 530], features: ["ogrzewanie", "lodówka"], deposit: 1500 },
  { model: "Antila 30 VIP", years: "2020–2021", berths: "8+2", maxPeople: 10, prices: [680, 850, 680, 850, 720, 790, 870, 780, 700, 650], features: ["ogrzewanie", "lodówka"], deposit: 1500, size: "OVER_9M" },
  { model: "Antila 33 VIP", years: "2017", berths: "8+2", maxPeople: 10, prices: [640, 830, 640, 830, 700, 760, 850, 760, 680, 630], features: ["ogrzewanie", "lodówka"], deposit: 1500, size: "OVER_9M" },
  { model: "Laguna 25", years: "2010", berths: "6+2", maxPeople: 8, prices: [210, 350, 210, 350, 250, 310, 350, 310, 210, 190] },
  { model: "Solina 27 VIP", years: "2013–2015", berths: "6+2", maxPeople: 8, prices: [350, 490, 350, 490, 400, 420, 440, 490, 430, 360], features: ["ogrzewanie", "lodówka"] },
  { model: "Solina 27", years: "2013–2015", berths: "6+2", maxPeople: 8, prices: [300, 440, 300, 440, 350, 390, 440, 390, 340, 280] },
  { model: "Solina 27", years: "2010", berths: "6+2", maxPeople: 8, prices: [240, 400, 260, 380, 330, 360, 400, 350, 290, 250] },
  { model: "Omega", years: "2010", berths: "5", maxPeople: 5, prices: [100, 120, 100, 120, 120, 120, 120, 120, 120, 110] },
  { model: "Galia 175 Open", years: "2014", berths: "5", maxPeople: 5, prices: Array(10).fill(450), category: "MOTOR", license: false, features: ["łódź motorowa"] },
];

const ADDONS = [
  { code: "SPRZATANIE_9", name: "Sprzątanie końcowe (jacht do 9 m)", pricing: "PER_BOOKING", price: 15000, mandatory: true },
  { code: "SPRZATANIE_9PLUS", name: "Sprzątanie końcowe (jacht powyżej 9 m)", pricing: "PER_BOOKING", price: 20000, mandatory: true },
  { code: "WC_CHEM", name: "WC chemiczne z materiałami", pricing: "PER_BOOKING", price: 8000 },
  { code: "OPROZNIENIE_WC", name: "Opróżnienie toalety po czarterze", pricing: "PER_BOOKING", price: 20000 },
  { code: "ZWIERZE", name: "Zwierzę na jachcie", pricing: "PER_BOOKING", price: 10000 },
  { code: "PARKING", name: "Parking w porcie (za dobę)", pricing: "PER_NIGHT", price: 2200 },
  { code: "SKIPER", name: "Skiper z wyżywieniem (od 250 zł netto/doba)", pricing: "ON_REQUEST", price: null },
  { code: "POSCIEL", name: "Pościel", pricing: "ON_REQUEST", price: null },
  { code: "PONTON", name: "Ponton z silnikiem", pricing: "ON_REQUEST", price: null },
  { code: "SUP", name: "Deska SUP", pricing: "ON_REQUEST", price: null },
] as const;

function slugify(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

async function main() {
  await prisma.seasonSettings.upsert({
    where: { year: 2027 },
    update: {},
    create: { year: 2027, weeklyStart: d("2027-06-19"), weeklyEnd: d("2027-08-28") },
  });

  const periods = [];
  for (const p of PERIODS_2027) {
    periods.push(
      await prisma.pricePeriod.upsert({
        where: { year_code: { year: 2027, code: p.code } },
        update: { name: p.name, startDate: d(p.start), endDate: d(p.end) },
        create: { year: 2027, code: p.code, name: p.name, startDate: d(p.start), endDate: d(p.end) },
      }),
    );
  }

  let order = 0;
  for (const t of FLEET) {
    const slug = slugify(`${t.model} ${t.years}`);
    const data = {
      model: t.model,
      yearLabel: t.years,
      berths: t.berths,
      maxPeople: t.maxPeople,
      category: t.category ?? "SAIL",
      sizeClass: t.size ?? "UP_TO_9M",
      licenseRequired: t.license ?? true,
      depositAmount: (t.deposit ?? 1000) * 100,
      features: t.features ?? [],
      bookableOnline: t.online ?? true,
      sortOrder: order++,
      description: "[OPIS JACHTU – do uzupełnienia: długość, kabiny, silnik, zanurzenie, wyposażenie]",
    };
    const type = await prisma.yachtType.upsert({ where: { slug }, update: data, create: { slug, ...data } });
    for (const [i, p] of periods.entries()) {
      await prisma.typePrice.upsert({
        where: { yachtTypeId_periodId: { yachtTypeId: type.id, periodId: p.id } },
        update: { pricePerNight: t.prices[i] * 100 },
        create: { yachtTypeId: type.id, periodId: p.id, pricePerNight: t.prices[i] * 100 },
      });
    }
    // ZAŁOŻENIE: 1 egzemplarz na wariant (Antila 27 VIP 2017–2019 i Antila 24.4 – 2, żeby pokazać pulę).
    const count = /antila-27-vip-2017|antila-24-4-vip-2022/.test(slug) ? 2 : 1;
    const existing = await prisma.yacht.count({ where: { yachtTypeId: type.id } });
    for (let i = existing; i < count; i++) {
      await prisma.yacht.create({ data: { yachtTypeId: type.id, name: `${t.model} (${t.years}) #${i + 1}`, sortOrder: order * 10 + i } });
    }
  }

  for (const [i, a] of ADDONS.entries()) {
    await prisma.addon.upsert({
      where: { code: a.code },
      update: { name: a.name, pricing: a.pricing, price: a.price, mandatory: "mandatory" in a ? a.mandatory : false, sortOrder: i },
      create: { code: a.code, name: a.name, pricing: a.pricing, price: a.price, mandatory: "mandatory" in a ? a.mandatory : false, sortOrder: i },
    });
  }

  const email = process.env.SEED_ADMIN_EMAIL ?? "admin@example.com";
  if (process.env.VERCEL === "1" && !process.env.SEED_ADMIN_PASSWORD) {
    throw new Error("Ustaw SEED_ADMIN_EMAIL i SEED_ADMIN_PASSWORD w ustawieniach projektu na Vercel (domyślne hasło nie może trafić do internetu).");
  }
  const password = process.env.SEED_ADMIN_PASSWORD ?? "zmien-to-haslo";
  await prisma.adminUser.upsert({
    where: { email },
    update: {},
    create: { email, name: "Właściciel", role: "OWNER", passwordHash: await bcrypt.hash(password, 10) },
  });
  console.log(`Seed OK. Panel: /admin, login ${email}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
