import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getEventBySlug } from "@/lib/events";
import { canTime } from "@/lib/timing-auth";
import { db, type NewTiming, type TimingPoint } from "@/lib/db";
import { bibPrefix, normalizeBib } from "@/lib/bib";

export const dynamic = "force-dynamic";

/** Menerima catatan waktu dari HP petugas (bisa banyak sekaligus, aman dikirim ulang) */
export async function POST(req: Request, ctx: RouteContext<"/api/timing/[slug]">) {
  const { slug } = await ctx.params;
  const event = await getEventBySlug(slug, true);
  if (!event) return NextResponse.json({ error: "Event tidak ditemukan" }, { status: 404 });
  if (!(await canTime(event))) return NextResponse.json({ error: "Tidak diizinkan. Masukkan PIN lagi." }, { status: 401 });

  let body: { records?: unknown[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Data tidak valid" }, { status: 400 });
  }

  const allowed = new Set<string>(["gun", "start", "finish", ...(event.timing?.checkpoints ?? []).map((c) => `cp:${c.id}`)]);
  const catIds = new Set(event.categories.map((c) => c.id));
  const prefix = bibPrefix(event);
  const now = Date.now();
  const recs: NewTiming[] = [];
  const accepted: string[] = [];
  const rejected: { client_id: string; reason: string }[] = [];

  for (const raw of (body.records ?? []).slice(0, 500)) {
    const r = raw as Record<string, unknown>;
    const client_id = String(r.client_id ?? "").slice(0, 64);
    const point = String(r.point ?? "");
    const time_ms = Number(r.time_ms);
    if (!client_id) continue;
    if (!allowed.has(point)) {
      rejected.push({ client_id, reason: "Titik timing tidak dikenal" });
      continue;
    }
    // waktu wajar: maks 3 hari ke belakang, 5 menit ke depan
    if (!Number.isFinite(time_ms) || time_ms < now - 3 * 86400_000 || time_ms > now + 5 * 60_000) {
      rejected.push({ client_id, reason: "Jam di HP tidak wajar" });
      continue;
    }
    let bib = String(r.bib ?? "");
    if (point === "gun") {
      if (bib !== "*" && !catIds.has(bib)) bib = "*";
    } else {
      bib = normalizeBib(bib, prefix);
      if (!/^[A-Z]{1,2}\d{3,}$/.test(bib)) {
        rejected.push({ client_id, reason: "Format BIB tidak valid" });
        continue;
      }
    }
    recs.push({
      event_slug: event.slug,
      bib,
      point: point as TimingPoint,
      time_ms: Math.round(time_ms),
      // dari HP petugas selalu dihitung sebagai "scan" (diketik atau kamera);
      // "manual" khusus koreksi admin yang mengalahkan hasil scan
      source: point === "gun" ? "gun" : "scan",
      device: String(r.device ?? "").slice(0, 40),
      client_id,
    });
    accepted.push(client_id);
  }

  const saved = await db.addTiming(recs);
  if (saved > 0) {
    revalidatePath(`/event/${event.slug}/hasil`);
    revalidatePath("/admin/hasil");
  }
  return NextResponse.json({ accepted, rejected, saved });
}
