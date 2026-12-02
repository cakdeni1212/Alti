import type { Metadata } from "next";
import Link from "next/link";
import { eventStatus, resultsOfficial, resultsVisible } from "@/content/site";
import { getPublicEvents } from "@/lib/events";
import { db } from "@/lib/db";
import { computeResults } from "@/lib/results";
import { tanggal } from "@/lib/format";
import { PageHero } from "@/components/PageHero";

export const metadata: Metadata = { title: "Hasil Lomba" };
export const dynamic = "force-dynamic";

export default async function HasilPage() {
  const events = await getPublicEvents();
  const withResults = events
    .filter((e) => resultsVisible(e))
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  const stats = await Promise.all(
    withResults.map(async (e) => {
      const [regs, recs] = await Promise.all([db.list(e.slug), db.listTiming(e.slug)]);
      const r = computeResults(e, regs, recs);
      return { finishers: r.filter((x) => x.status === "FINISHED").length, total: r.length };
    }),
  );
  const upcoming = events.filter((e) => !resultsVisible(e) && eventStatus(e) !== "past" && e.date);

  return (
    <>
      <PageHero eyebrow="Timing" title="Hasil Lomba">
        Cari waktumu, lihat peringkat, dan download e-sertifikat.
      </PageHero>
      <section className="mx-auto max-w-6xl px-5 py-12">
        {withResults.length === 0 ? (
          <div className="card p-8 text-center">
            <p className="text-4xl">⏱️</p>
            <h2 className="mt-2 text-2xl font-bold">Belum ada hasil lomba</h2>
            <p className="mt-1 text-ink/60">Hasil & e-sertifikat akan tampil di sini saat lomba berlangsung.</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {withResults.map((e, i) => {
              const live = !resultsOfficial(e);
              return (
                <Link
                  key={e.slug}
                  href={`/event/${e.slug}/hasil`}
                  className="card group flex flex-col gap-4 p-6 transition hover:border-dusk/30 hover:shadow-lg hover:shadow-dusk/5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-2xl font-bold leading-tight">{e.title}</h2>
                      <p className="mt-1 text-sm text-ink/60">
                        {e.date ? tanggal(e.date) : e.dateLabel} · {e.location}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${live ? "bg-red-500 text-white" : "bg-emerald-100 text-emerald-900"}`}
                    >
                      {live ? "● LIVE" : "Hasil resmi"}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {e.categories.map((c) => (
                      <span key={c.id} className="rounded-full bg-sand px-2.5 py-1 font-medium text-ink/70">{c.name}</span>
                    ))}
                  </div>
                  <div className="mt-auto flex items-center justify-between text-sm">
                    <span className="text-ink/60">
                      <b className="text-ink">{stats[i].finishers}</b> finisher dari {stats[i].total} peserta
                    </span>
                    <span className="font-semibold text-ember group-hover:underline">Lihat hasil & sertifikat →</span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
        {upcoming.length > 0 && (
          <div className="mt-10">
            <p className="eyebrow">Segera</p>
            <ul className="mt-3 divide-y divide-ink/10 rounded-2xl border border-ink/10 bg-white">
              {upcoming.map((e) => (
                <li key={e.slug} className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 text-sm">
                  <span>
                    <b>{e.title}</b> <span className="text-ink/55">· {tanggal(e.date!)}</span>
                  </span>
                  <span className="text-ink/55">{e.results?.auto === false ? "Hasil live tampil di sini saat lomba" : "Hasil live otomatis tampil di sini pada hari H"}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </>
  );
}
