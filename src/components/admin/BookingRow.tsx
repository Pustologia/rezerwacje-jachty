import Link from "next/link";
import type { Booking, Customer, Yacht } from "@prisma/client";
import { StatusBadge } from "@/components/StatusBadge";
import { formatShort, toISO } from "@/lib/domain/dates";

export function BookingRow({ b, hint }: { b: Booking & { yacht: Yacht; customer: Customer | null }; hint?: string }) {
  return (
    <Link href={`/admin/rezerwacje/${b.id}`} className="flex min-h-14 items-center gap-3 border-b border-line px-3 py-2 last:border-0 hover:bg-sand">
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{b.kind === "BLOCK" ? "Blokada serwisowa" : `${b.customer?.firstName ?? ""} ${b.customer?.lastName ?? ""}`}</p>
        <p className="truncate text-sm text-muted">{b.yacht.name} · {formatShort(toISO(b.startDate))}–{formatShort(toISO(b.endDate))}</p>
        {hint && <p className={`text-sm ${b.status === "OPTION" ? "font-semibold text-option" : "text-muted"}`}>{hint}</p>}
      </div>
      <StatusBadge status={b.status} kind={b.kind} />
    </Link>
  );
}

export function Section({ title, count, children, action }: { title: string; count?: number; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-3 py-2.5">
        <h2 className="font-bold">{title}{count != null && <span className="ml-2 text-sm font-normal text-muted">{count}</span>}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export const Empty = ({ text }: { text: string }) => <p className="px-3 py-4 text-sm text-muted">{text}</p>;
