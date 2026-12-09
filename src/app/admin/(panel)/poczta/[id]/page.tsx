import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";

export default async function Mail({ params }: { params: Promise<{ id: string }> }) {
  const m = await prisma.emailLog.findUnique({ where: { id: (await params).id } });
  if (!m) notFound();
  return (
    <div className="grid gap-3">
      <div className="card p-4">
        <h1 className="font-bold">{m.subject}</h1>
        <p className="text-sm text-muted">Do: {m.to} · {m.status}{m.error ? ` · ${m.error}` : ""}</p>
      </div>
      <iframe title="Podgląd maila" srcDoc={m.html} sandbox="" className="h-[70vh] w-full rounded-xl border border-line bg-white" />
    </div>
  );
}
