import nodemailer, { type Transporter } from "nodemailer";
import { prisma } from "./db";

/**
 * Wysyłka maili. Bez SMTP_URL (np. lokalnie i w wersji demo) maile tylko trafiają
 * do dziennika EmailLog – podgląd w panelu admina, zakładka „Poczta”.
 * Pod Brevo / SendGrid / dowolny SMTP wystarczy ustawić SMTP_URL i MAIL_FROM.
 */
let transport: Transporter | null | undefined;
function getTransport() {
  if (transport === undefined) transport = process.env.SMTP_URL ? nodemailer.createTransport(process.env.SMTP_URL) : null;
  return transport;
}

export async function sendMail(m: { to: string; subject: string; html: string; template: string; bookingId?: string }) {
  const t = getTransport();
  let status = "logged";
  let error: string | undefined;
  if (t) {
    try {
      await t.sendMail({ from: process.env.MAIL_FROM, to: m.to, subject: m.subject, html: m.html });
      status = "sent";
    } catch (e) {
      status = "failed";
      error = e instanceof Error ? e.message : String(e);
      console.error("Błąd wysyłki maila", error);
    }
  }
  await prisma.emailLog.create({ data: { to: m.to, subject: m.subject, html: m.html, template: m.template, status, error, bookingId: m.bookingId } });
}
