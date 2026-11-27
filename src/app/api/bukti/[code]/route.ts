import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Menampilkan bukti transfer — hanya untuk admin */
export async function GET(_req: Request, ctx: RouteContext<"/api/bukti/[code]">) {
  if (!(await isAdmin())) return new NextResponse("Unauthorized", { status: 401 });
  const { code } = await ctx.params;
  const reg = await db.getByCode(code);
  if (!reg?.proof_path) return new NextResponse("Not found", { status: 404 });
  const file = await db.readProof(reg.proof_path);
  if (!file) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(file.body, {
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
