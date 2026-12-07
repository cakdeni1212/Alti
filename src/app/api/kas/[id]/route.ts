import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Menampilkan nota/bukti transaksi keuangan — hanya untuk admin */
export async function GET(_req: Request, ctx: RouteContext<"/api/kas/[id]">) {
  if (!(await isAdmin())) return new NextResponse("Unauthorized", { status: 401 });
  const { id } = await ctx.params;
  const t = await db.getFinance(id).catch(() => null);
  if (!t?.receipt) return new NextResponse("Not found", { status: 404 });
  const file = await db.readProof(t.receipt);
  if (!file) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(file.body, {
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
