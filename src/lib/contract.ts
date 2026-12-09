import path from "node:path";
import PDFDocument from "pdfkit";
import type { Booking, BookingAddon, Addon, Customer, Yacht, YachtType } from "@prisma/client";
import { COMPANY } from "./company";
import { formatPL, toISO } from "./domain/dates";
import { pln, type Quote } from "./domain/pricing";

type Full = Booking & { yacht: Yacht & { yachtType: YachtType }; customer: Customer | null; addons: (BookingAddon & { addon: Addon })[] };

const FONT_DIR = path.join(process.cwd(), "node_modules", "dejavu-fonts-ttf", "ttf");

/**
 * Umowa czarteru w PDF. Treść warunków to PLACEHOLDER – zostanie zastąpiona
 * wzorem umowy i OWU od Macieja (wg ustaleń: na samym końcu).
 */
export function contractPdf(b: Full): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50, info: { Title: `Umowa czarteru ${b.number}` } });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.registerFont("R", path.join(FONT_DIR, "DejaVuSans.ttf"));
    doc.registerFont("B", path.join(FONT_DIR, "DejaVuSans-Bold.ttf"));
    const t = b.yacht.yachtType;
    const c = b.customer;
    const q = b.priceBreakdown as unknown as Quote | null;

    doc.font("B").fontSize(16).fillColor("#10253D").text(`Umowa czarteru jachtu nr ${b.number}`, { align: "center" });
    doc.moveDown(0.3).font("R").fontSize(9).fillColor("#4a5b6c").text(`zawarta ${formatPL(toISO(b.createdAt))}`, { align: "center" });
    doc.moveDown(1.2).fillColor("#000");

    const section = (title: string) => doc.moveDown(0.6).font("B").fontSize(11).text(title).moveDown(0.2).font("R").fontSize(10);
    const row = (k: string, v: string) => doc.font("R").fontSize(10).text(`${k}: `, { continued: true }).font("B").text(v);

    section("1. Strony umowy");
    row("Armator", `${COMPANY.name}, ${COMPANY.legal}`);
    row("Czarterujący", c ? `${c.firstName} ${c.lastName}` : "—");
    if (c) {
      row("Adres", c.address || "[ADRES]");
      row("Telefon / e-mail", `${c.phone} / ${c.email}`);
      row("Nr patentu", c.licenseNumber || "[NR PATENTU]");
    }

    section("2. Przedmiot umowy");
    row("Jacht", `${t.model} (rocznik ${t.yearLabel}), egz. ${b.yacht.name}`);
    row("Liczba koi / osób", `${t.berths} / ${b.people}`);
    row("Port", COMPANY.port);
    row("Przekazanie jachtu", `${formatPL(toISO(b.startDate))}, ${COMPANY.pickupHours}`);
    row("Zwrot jachtu", `${formatPL(toISO(b.endDate))}, ${COMPANY.returnHours}`);

    section("3. Cena i płatności");
    for (const l of q?.lines ?? []) row(l.label, l.kind === "info" ? "cena do ustalenia" : pln(l.amount));
    row("Razem", pln(b.totalPrice));
    row("Zaliczka", q ? pln(q.advance) : "[ZALICZKA]");
    row("Kaucja zwrotna", pln(t.depositAmount));
    doc.moveDown(0.3).font("R").fontSize(9).fillColor("#4a5b6c")
      .text(`[PLACEHOLDER] Termin i sposób wpłaty zaliczki, termin dopłaty, zasady pobrania i zwrotu kaucji. Konto: ${COMPANY.bankAccount}.`)
      .fillColor("#000");

    section("4. Rezygnacja");
    doc.fontSize(9).fillColor("#4a5b6c").text("[PLACEHOLDER] Zasady rezygnacji i zwrotów – do uzupełnienia na podstawie obecnego wzoru umowy.").fillColor("#000");

    section("5. Ogólne warunki umowy");
    doc.fontSize(9).fillColor("#4a5b6c").text("[PLACEHOLDER] Treść OWU / regulaminu czarteru. Czarterujący oświadcza, że posiada uprawnienia co najmniej żeglarza jachtowego.").fillColor("#000");

    doc.moveDown(3);
    const y = doc.y;
    doc.fontSize(9).text("……………………………………", 50, y).text("Armator", 50, y + 14);
    doc.text("……………………………………", 330, y).text("Czarterujący", 330, y + 14);
    doc.end();
  });
}
