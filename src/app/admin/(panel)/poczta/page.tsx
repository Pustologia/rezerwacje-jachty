import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Empty, Section } from "@/components/admin/BookingRow";

export const metadata: Metadata = { title: "Poczta" };

export default async function Outbox() {
  const mails = await prisma.emailLog.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  return (
    <div className="grid gap-3">
      <h1 className="text-2xl font-bold">Wysłane maile</h1>
      {!process.env.SMTP_URL && <p className="rounded-lg bg-option-50 p-3 text-sm text-option">Tryb demo: SMTP nie jest ustawiony, maile są tylko zapisywane tutaj.</p>}
      <Section title="Ostatnie" count={mails.length}>
        {mails.length ? mails.map((m) => (
          <Link key={m.id} href={`/admin/poczta/${m.id}`} className="block border-b border-line px-3 py-2 last:border-0 hover:bg-sand">
            <p className="truncate font-semibold">{m.subject}</p>
            <p className="text-sm text-muted">{m.to} · {new Intl.DateTimeFormat("pl-PL", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Warsaw" }).format(m.createdAt)} · {m.status}</p>
          </Link>
        )) : <Empty text="Brak maili." />}
      </Section>
    </div>
  );
}
