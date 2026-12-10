import type { BookingKind, BookingStatus } from "@prisma/client";

const STYLES: Record<BookingStatus, string> = {
  OPTION: "bg-option-50 text-option",
  CONFIRMED: "bg-lake-50 text-lake",
  PAID: "bg-navy text-white",
  CANCELLED: "bg-gray-100 text-gray-500",
  EXPIRED: "bg-gray-100 text-gray-500",
};
const LABELS: Record<BookingStatus, string> = {
  OPTION: "niepotwierdzona",
  CONFIRMED: "potwierdzona",
  PAID: "opłacona",
  CANCELLED: "anulowana",
  EXPIRED: "wygasła",
};

export function StatusBadge({ status, kind }: { status: BookingStatus; kind?: BookingKind }) {
  if (kind === "BLOCK") return <span className="badge bg-gray-200 text-gray-700">blokada</span>;
  return <span className={`badge ${STYLES[status]}`}>{LABELS[status]}</span>;
}
