import Link from "next/link";
import type { YachtType } from "@prisma/client";
import { pln } from "@/lib/domain/pricing";

export function YachtSilhouette({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 100" aria-hidden="true" className={className}>
      <rect width="160" height="100" fill="#e7f3f4" />
      <path d="M0 78 Q40 72 80 78 T160 78 V100 H0Z" fill="#b9dde0" />
      <path d="M78 14v56H36z" fill="#10253D" />
      <path d="M84 24v46h30z" fill="#0B6B74" />
      <path d="M30 72h100l-10 12H42z" fill="#10253D" />
    </svg>
  );
}

export function YachtCard({ type, priceLabel, href, extra }: { type: YachtType; priceLabel: string; href: string; extra?: React.ReactNode }) {
  return (
    <Link href={href} className="card group flex flex-col overflow-hidden transition hover:shadow-md">
      <YachtSilhouette className="aspect-[16/10] w-full" />
      <div className="flex flex-1 flex-col gap-1 p-4">
        <h3 className="text-lg font-bold group-hover:text-lake">{type.model}</h3>
        <p className="text-sm text-muted">
          rocznik {type.yearLabel} · {type.berths} koi · {type.category === "MOTOR" ? "motorowy" : "żaglowy"}
          {type.licenseRequired ? " · wymagany patent" : " · bez patentu"}
        </p>
        {type.features.length > 0 && <p className="text-xs text-muted">{type.features.join(", ")}</p>}
        <div className="mt-auto flex items-end justify-between pt-3">
          <span className="text-sm text-muted">{extra}</span>
          <span className="font-display text-lg font-bold text-navy">{priceLabel}</span>
        </div>
      </div>
    </Link>
  );
}

export const fromPrice = (min: number) => `od ${pln(min)} / doba`;
