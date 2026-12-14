import type { Metadata } from "next";
import Link from "next/link";
import { resultsOfficial, resultsVisible } from "@/content/site";
import { notFound } from "next/navigation";
import { getEventBySlug } from "@/lib/events";
import { db } from "@/lib/db";
import { computeResults, gunTimes } from "@/lib/results";
import { tanggal } from "@/lib/format";
import { ResultsView } from "./ResultsView";
import { tracks } from "@/content/tracks";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/event/[slug]/hasil">): Promise<Metadata> {
  const e = await getEventBySlug((await params).slug);
  return { title: e ? `Hasil ${e.title}` : "Hasil lomba" };
}

export default async function ResultsPage({ params }: PageProps<"/event/[slug]/hasil">) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();

  if (!resultsVisible(event)) {
    return (
      <div className="mx-auto max-w-md px-5 py-24 text-center">
        <p className="text-5xl">⏱️</p>
        <h1 className="mt-3 text-3xl font-bold">Hasil belum tersedia</h1>
        <p className="mt-2 text-ink/60">Hasil {event.title} akan tampil di sini saat lomba berlangsung.</p>
        <Link href={`/event/${slug}`} className="btn-primary mt-6">Kembali ke event</Link>
      </div>
    );
  }

  const [regs, records] = await Promise.all([db.list(event.slug), db.listTiming(event.slug)]);
  const results = computeResults(event, regs, records);
  const gun = gunTimes(records);
  const official = resultsOfficial(event);

  return (
    <>
      <section className="bg-ink contour text-white">
        <div className="mx-auto max-w-5xl px-5 pb-10 pt-8">
          <Link href={`/event/${slug}`} className="text-sm text-white/70 hover:text-white">← {event.title}</Link>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className={`chip ${official ? "bg-emerald-400 text-emerald-950" : "bg-ember text-white"}`}>
              {official ? "Official result" : <><span className="h-2 w-2 animate-pulse rounded-full bg-white" /> Live</>}
            </span>
            <span className="text-sm text-white/65">{event.date ? tanggal(event.date) : event.dateLabel}</span>
          </div>
          <h1 className="mt-3 text-5xl font-extrabold uppercase leading-[0.95] md:text-6xl">Hasil lomba</h1>
          <p className="mt-2 text-white/70">
            {event.categories.map((c) => `${c.name} · ${c.distanceKm} km${c.cutoffHours ? ` · COT ${c.cutoffHours} jam` : ""}`).join("  |  ")}
            {gun["*"] && ` · Gun start ${new Date(gun["*"]).toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta" })}`}
          </p>
          {tracks[slug] && (
            <Link href={`/event/${slug}/replay`} className="btn mt-5 bg-white text-ink hover:bg-sand">▶ Race replay</Link>
          )}
        </div>
      </section>
      <ResultsView
        slug={slug}
        replay={!!tracks[slug]}
        live={!official}
        categories={event.categories.map((c) => ({ id: c.id, name: c.name }))}
        checkpoints={(event.timing?.checkpoints ?? []).map((c) => ({ id: c.id, name: c.name, km: c.km }))}
        results={results.map((r) => ({ ...r, code: undefined }))}
      />
    </>
  );
}
