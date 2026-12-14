import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getEventBySlug } from "@/lib/events";
import { db } from "@/lib/db";
import { computeResults } from "@/lib/results";
import { resultsVisible } from "@/content/site";
import { tracks } from "@/content/tracks";
import { buildReplay } from "@/lib/replay";
import { RaceReplay } from "./RaceReplay";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/event/[slug]/replay">): Promise<Metadata> {
  const { slug } = await params;
  const e = await getEventBySlug(slug);
  return { title: e ? `Race replay · ${e.title}` : "Race replay" };
}

export default async function ReplayPage({ params, searchParams }: PageProps<"/event/[slug]/replay">) {
  const { slug } = await params;
  const sp = await searchParams;
  const event = await getEventBySlug(slug);
  const track = tracks[slug];
  if (!event || !track || !resultsVisible(event)) notFound();
  const [regs, records] = await Promise.all([db.list(event.slug), db.listTiming(event.slug)]);
  const data = buildReplay(event, computeResults(event, regs, records));

  return (
    <div className="mx-auto max-w-5xl px-5 py-8">
      <Link href={`/event/${slug}/hasil`} className="text-sm text-ink/60 hover:text-ink">← Hasil lomba</Link>
      <h1 className="mt-2 text-4xl font-bold uppercase">Race replay</h1>
      <p className="mb-6 text-ink/60">{event.title} — lihat ulang jalannya lomba di jalur asli.</p>
      {data.runners.length === 0 ? (
        <p className="card p-8 text-center text-ink/60">Belum ada data waktu peserta.</p>
      ) : (
        <RaceReplay data={data} track={track} initialBib={typeof sp.bib === "string" ? sp.bib : undefined} />
      )}
    </div>
  );
}
