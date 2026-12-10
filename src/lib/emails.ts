import type { Booking, Customer, Yacht, YachtType } from "@prisma/client";
import { appUrl, COMPANY } from "./company";
import { formatPL, toISO } from "./domain/dates";
import { pln, type Quote } from "./domain/pricing";
import { sendMail } from "./mailer";
import { statusLabel } from "./bookings";

type Full = Booking & { yacht: Yacht & { yachtType: YachtType }; customer: Customer | null };

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function layout(title: string, body: string) {
  return `<!doctype html><html lang="pl"><body style="margin:0;background:#f4f6f8;font-family:Inter,Arial,sans-serif;color:#10253D">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:560px;background:#fff;border-radius:12px;overflow:hidden">
<tr><td style="background:#10253D;color:#fff;padding:20px 24px;font-size:18px;font-weight:700">${esc(COMPANY.name)}</td></tr>
<tr><td style="padding:24px"><h1 style="font-size:20px;margin:0 0 16px">${esc(title)}</h1>${body}</td></tr>
<tr><td style="padding:16px 24px;background:#f4f6f8;font-size:12px;color:#4a5b6c">${esc(COMPANY.port)} · tel. ${esc(COMPANY.phone)} · ${esc(COMPANY.email)}</td></tr>
</table></td></tr></table></body></html>`;
}

function summary(b: Full) {
  const q = b.priceBreakdown as unknown as Quote | null;
  const rows = (q?.lines ?? [])
    .map((l) => `<tr><td style="padding:4px 0">${esc(l.label)}</td><td align="right">${l.kind === "info" ? "—" : pln(l.amount)}</td></tr>`)
    .join("");
  return `<p style="margin:0 0 12px"><b>${esc(b.yacht.yachtType.model)}</b> (${esc(b.yacht.yachtType.yearLabel)})<br>
${formatPL(toISO(b.startDate))} od ${COMPANY.pickupHours} – ${formatPL(toISO(b.endDate))} do ${COMPANY.returnHours}<br>
Nr rezerwacji: <b>${esc(b.number)}</b></p>
<table width="100%" style="font-size:14px;border-top:1px solid #e3e8ee;margin-bottom:8px">${rows}
<tr><td style="padding-top:8px;border-top:1px solid #e3e8ee"><b>Razem</b></td><td align="right" style="padding-top:8px;border-top:1px solid #e3e8ee"><b>${pln(b.totalPrice)}</b></td></tr></table>`;
}

const button = (href: string, text: string) =>
  `<p style="margin:20px 0"><a href="${href}" style="background:#0B6B74;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;display:inline-block">${esc(text)}</a></p>`;

export async function mailBookingCreated(b: Full) {
  if (!b.customer) return;
  const q = b.priceBreakdown as unknown as Quote | null;
  const link = `${appUrl()}/moja-rezerwacja/${b.accessToken}`;
  const expires = b.optionExpiresAt ? new Intl.DateTimeFormat("pl-PL", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Warsaw" }).format(b.optionExpiresAt) : "";
  await sendMail({
    to: b.customer.email,
    subject: `Rezerwacja ${b.number} – ${b.yacht.yachtType.model}, termin wstępnie zarezerwowany`,
    template: "booking_created",
    bookingId: b.id,
    html: layout(
      "Dziękujemy, termin czeka na Ciebie",
      `<p>Dzień dobry ${esc(b.customer.firstName)},</p>
<p>trzymamy dla Ciebie jacht do <b>${expires}</b>. Rezerwacja stanie się potwierdzona po wpłacie zaliczki <b>${q ? pln(q.advance) : ""}</b>.</p>
${summary(b)}
<p style="font-size:13px;color:#4a5b6c">[ZASADY ZALICZKI, DOPŁATY I REZYGNACJI – do uzupełnienia]. Kaucja zwrotna: ${pln(b.yacht.yachtType.depositAmount)}.</p>
${button(link, "Moja rezerwacja: płatność i umowa")}`,
    ),
  });
}

export async function mailAdminNewBooking(b: Full) {
  const to = process.env.ADMIN_NOTIFY_EMAIL;
  if (!to) return;
  await sendMail({
    to,
    subject: `Nowa rezerwacja ${b.number}: ${b.yacht.name}, ${toISO(b.startDate)}`,
    template: "admin_new_booking",
    bookingId: b.id,
    html: layout(
      `Nowa rezerwacja ${b.number}`,
      `<p>${esc(b.customer ? `${b.customer.firstName} ${b.customer.lastName}, ${b.customer.phone}, ${b.customer.email}` : "")}</p>${summary(b)}${button(`${appUrl()}/admin/rezerwacje/${b.id}`, "Otwórz w panelu")}`,
    ),
  });
}

export async function mailBookingChanged(b: Full, changes: string[]) {
  if (!b.customer) return;
  await sendMail({
    to: b.customer.email,
    subject: `Zmiana w rezerwacji ${b.number}`,
    template: "booking_changed",
    bookingId: b.id,
    html: layout(
      "Twoja rezerwacja została zaktualizowana",
      `<p>Dzień dobry ${esc(b.customer.firstName)},</p><p>wprowadziliśmy zmiany:</p><ul>${changes.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
<p>Aktualny status: <b>${esc(statusLabel(b.status))}</b></p>${summary(b)}${button(`${appUrl()}/moja-rezerwacja/${b.accessToken}`, "Zobacz rezerwację")}`,
    ),
  });
}

export async function mailDailySummary(html: string) {
  const to = process.env.ADMIN_NOTIFY_EMAIL;
  if (!to) return;
  await sendMail({ to, subject: "Plan dnia: odbiory, zwroty, wygasające opcje", template: "daily_summary", html: layout("Plan dnia", html) });
}
