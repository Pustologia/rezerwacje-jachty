import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingForm } from "./BookingForm";
import { prisma } from "@/lib/db";
import { availableAddons, freeYachts, quoteFor } from "@/lib/bookings";
import { getSettings } from "@/lib/season";
import { formatPL, todayISO } from "@/lib/domain/dates";
import { validateStay } from "@/lib/domain/rules";
import { pln } from "@/lib/domain/pricing";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Rezerwacja" };

export default async function BookingPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ od?: string; do?: string; osoby?: string }> }) {
  const { slug } = await params;
  const { od = "", do: end = "", osoby } = await searchParams;
  const type = await prisma.yachtType.findUnique({ where: { slug } });
  if (!type || !type.bookableOnline) notFound();
  const { rules, pricing } = await getSettings();
  const err = validateStay(od, end, rules, todayISO());
  const free = err ? [] : await freeYachts(od, end, { typeId: type.id });
  if (err || !free.length) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <h1 className="text-2xl font-bold">{type.model}</h1>
        <p className="card mt-4 p-4 text-option">{err?.message ?? "Ten jacht jest już zajęty w wybranym terminie."}</p>
        <Link href={`/jachty/${slug}`} className="btn-ghost mt-4">Wybierz inny termin</Link>
      </div>
    );
  }
  const [quote, addons] = await Promise.all([quoteFor({ yachtTypeId: type.id, start: od, end }), availableAddons(type.id)]);
  const addonViews = addons.map((a) => ({
    id: a.id, name: a.name, pricing: a.pricing, price: a.price, mandatory: a.mandatory,
    total: a.price == null ? 0 : a.pricing === "PER_NIGHT" ? a.price * quote.nights : a.price,
  }));

  return (
    <div className="mx-auto grid max-w-5xl gap-6 px-4 py-8 lg:grid-cols-[1fr_340px]">
      <div>
        <p className="text-sm text-muted"><Link href={`/jachty/${slug}`} className="underline">← {type.model}</Link></p>
        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Rezerwacja: {type.model}</h1>
        <p className="mt-1 text-muted">{formatPL(od)} (od 17:00) – {formatPL(end)} (do 11:00) · {quote.nights} dób · do {type.maxPeople} osób</p>
        <details className="card mt-4 p-4 lg:hidden">
          <summary className="flex cursor-pointer list-none justify-between font-semibold"><span>Co obejmuje cena</span><span className="text-lake">{pln(quote.total)}</span></summary>
          <ul className="mt-3 grid gap-2 text-sm">
            {quote.lines.map((l, i) => (
              <li key={i} className="flex justify-between gap-3"><span className="text-muted">{l.label}</span><span className="whitespace-nowrap">{l.kind === "info" ? "—" : pln(l.amount)}</span></li>
            ))}
          </ul>
          <p className="mt-3 border-t border-line pt-3 text-sm">Kaucja zwrotna przy odbiorze: <b>{pln(type.depositAmount)}</b></p>
        </details>
        <div className="mt-6">
          <BookingForm yachtTypeId={type.id} start={od} end={end} maxPeople={type.maxPeople} base={quote.total} addons={addonViews}
            advancePercent={pricing.advancePercent} defaultPeople={Number(osoby) || undefined} licenseRequired={type.licenseRequired} />
        </div>
      </div>
      <aside className="card hidden h-fit p-4 lg:sticky lg:top-20 lg:block">
        <h2 className="font-bold">Podsumowanie ceny</h2>
        <ul className="mt-3 grid gap-2 text-sm">
          {quote.lines.map((l, i) => (
            <li key={i} className="flex justify-between gap-3"><span className="text-muted">{l.label}</span><span className="whitespace-nowrap">{l.kind === "info" ? "—" : pln(l.amount)}</span></li>
          ))}
        </ul>
        <p className="mt-3 border-t border-line pt-3 text-sm">Kaucja zwrotna przy odbiorze: <b>{pln(type.depositAmount)}</b></p>
      </aside>
    </div>
  );
}
