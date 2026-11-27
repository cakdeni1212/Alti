import { NextResponse } from "next/server";
import { db } from "@/lib/db";

/** Menyajikan foto background yang diupload admin (publik) */
export async function GET(_req: Request, ctx: RouteContext<"/api/media/[name]">) {
  const { name } = await ctx.params;
  if (!/^[\w.-]+$/.test(name)) return new NextResponse("Not found", { status: 404 });
  const file = await db.readMedia(name);
  if (!file) return new NextResponse("Not found", { status: 404 });
  if ("redirect" in file) return NextResponse.redirect(file.redirect, 307);
  return new NextResponse(file.body, {
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
