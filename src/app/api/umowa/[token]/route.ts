import { prisma } from "@/lib/db";
import { contractPdf } from "@/lib/contract";

export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const b = await prisma.booking.findUnique({
    where: { accessToken: token },
    include: { yacht: { include: { yachtType: true } }, customer: true, addons: { include: { addon: true } } },
  });
  if (!b || b.kind !== "BOOKING") return new Response("Nie znaleziono", { status: 404 });
  const pdf = await contractPdf(b);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="umowa-${b.number}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
