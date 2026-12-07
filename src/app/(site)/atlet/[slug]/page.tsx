import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { altiResultsFor } from "@/lib/athletes";
import { fmtNum, initials, itraUrl } from "@/lib/athlete";
import { statusLabelResult } from "@/lib/results";
import { tanggal } from "@/lib/format";

export const revalidate = 300;

async function load(slug: string) {
  try {
    const a = await db.getAthlete(slug);
    return a?.published ? a : null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: PageProps<"/atlet/[slug]">): Promise<Metadata> {
  const a = await load((await params).slug);
  return { title: a ? `${a.name} · Atlet Probolinggo` : "Atlet" };
}

export default async function AtletDetail({ params, searchParams }: PageProps<"/atlet/[slug]">) {
  const { slug } = await params;
  const { tahun } = await searchParams;
  const a = await load(slug);
  if (!a) notFound();
  const alti = await altiResultsFor(a);
  const t = a.itra;
  const results = t?.results ?? [];
  const years = [...new Set(results.map((r) => r.date.slice(0, 4)))].sort().reverse();
  const thisYear = String(new Date().getFullYear());
  const year = typeof tahun === "string" && (years.includes(tahun) || tahun === "semua") ? tahun : years.includes(thisYear) ? thisYear : (years[0] ?? "semua");
  const shown = year === "semua" ? results : results.filter((r) => r.date.startsWith(year));
  const podium = shown.filter((r) => r.genderRank && r.genderRank <= 3).length;
  const yearKm = shown.reduce((s, r) => s + (r.distanceKm ?? 0), 0);
  const g = a.gender === "L" ? "putra" : "putri";

  return (
    <>
      <section className="bg-kaldera contour relative text-white">
        <div className="mx-auto max-w-5xl px-5 pb-10 pt-8">
          <Link href="/atlet" className="text-sm text-white/75 hover:text-white">← Atlet Probolinggo</Link>
          <div className="mt-5 flex flex-wrap items-center gap-5">
            <span className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full bg-ink/30 font-display text-3xl font-bold ring-4 ring-white/25">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {a.photo ? <img src={a.photo} alt={a.name} className="h-full w-full object-cover" /> : initials(a.name)}
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="text-4xl font-extrabold uppercase leading-none md:text-5xl">{a.name}</h1>
              <p className="mt-2 text-white/80">
                {a.gender === "L" ? "Putra" : "Putri"}
                {t?.ageCategory ? ` · ${t.ageCategory}` : a.birthYear ? ` · lahir ${a.birthYear}` : ""}
                {a.city ? ` · ${a.city}` : ""}
                {a.community ? ` · ${a.community}` : ""}
              </p>
              {a.itraId && (
                <a href={itraUrl(a.itraId)} target="_blank" rel="noreferrer" className="chip mt-3 bg-white/15 font-mono text-white hover:bg-white/25">
                  ITRA-{a.itraId} ↗
                </a>
              )}
            </div>
            {t?.pi !== undefined && (
              <div className="rounded-2xl bg-black/25 px-6 py-4 text-center">
                <div className="text-[11px] font-semibold uppercase tracking-widest text-white/70">Poin ITRA</div>
                <div className="font-display text-6xl font-extrabold leading-none">{t.pi}</div>
                {t.level && <div className="mt-1 text-sm font-semibold text-white/85">{t.level}</div>}
              </div>
            )}
          </div>
          {a.bio && <p className="mt-6 max-w-3xl text-white/85">{a.bio}</p>}
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-5 py-10">
        {t && (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Rank Indonesia" value={t.rankNational ? `#${fmtNum(t.rankNational.rank)}` : "–"} sub={t.rankNational?.of ? `dari ${fmtNum(t.rankNational.of)} ${g}` : ""} />
            <Stat label="Rank dunia" value={t.rankWorld ? `#${fmtNum(t.rankWorld.rank)}` : "–"} sub={t.worldTop !== undefined ? `top ${t.worldTop}% dunia` : ""} />
            <Stat label="Race finish" value={fmtNum(t.finishedRaces ?? (results.length || undefined))} sub={t.totalTime ? `${t.totalTime} di jalur` : ""} />
            <Stat
              label="Total jarak"
              value={t.totalDistanceKm !== undefined ? `${fmtNum(Math.round(t.totalDistanceKm))} km` : "–"}
              sub={t.totalElevationM !== undefined ? `+${fmtNum(t.totalElevationM)} m nanjak` : ""}
            />
          </div>
        )}

        {/* RIWAYAT RACE */}
        <section className="mt-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Riwayat race</p>
              <h2 className="mt-1 text-3xl font-bold">
                {year === "semua" ? `${results.length} race` : `Tahun ${year}: ${shown.length} race`}
              </h2>
              {shown.length > 0 && (
                <p className="mt-1 text-sm text-ink/60">
                  {fmtNum(Math.round(yearKm))} km{podium ? ` · ${podium}× podium (top 3 ${g})` : ""}
                </p>
              )}
            </div>
            {years.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {[...years, "semua"].map((y) => (
                  <Link
                    key={y}
                    href={`/atlet/${a.slug}?tahun=${y}`}
                    scroll={false}
                    className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${y === year ? "bg-ink text-white" : "bg-white text-ink/65 ring-1 ring-ink/10 hover:text-ink"}`}
                  >
                    {y === "semua" ? "Semua" : y}
                  </Link>
                ))}
              </div>
            )}
          </div>

          {shown.length === 0 ? (
            <p className="card mt-4 p-6 text-center text-ink/50">Belum ada data race{year !== "semua" ? ` di tahun ${year}` : ""}.</p>
          ) : (
            <ul className="mt-4 space-y-2">
              {shown.map((r) => (
                <li key={`${r.date}-${r.race}`} className="card flex flex-wrap items-center gap-4 p-4">
                  <span
                    className={`font-display flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-xl font-bold ${
                      r.genderRank === 1 ? "bg-amber-300 text-amber-950" : r.genderRank === 2 ? "bg-zinc-200 text-zinc-800" : r.genderRank === 3 ? "bg-orange-300 text-orange-950" : "bg-sand text-ink/60"
                    }`}
                    title={r.genderRank ? `Peringkat ${r.genderRank} ${g}` : undefined}
                  >
                    {r.genderRank ?? (r.dnf ? "DNF" : "–")}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{r.race}</span>
                    <span className="block text-xs text-ink/55">
                      {tanggal(r.date)}
                      {r.category ? ` · ${r.category}` : ""}
                      {r.distanceKm !== undefined ? ` · ${r.distanceKm} km` : ""}
                      {r.elevationM !== undefined ? ` / +${fmtNum(r.elevationM)} m` : ""}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block font-mono font-semibold">{r.time ?? "–"}</span>
                    {r.genderRank && <span className="block text-xs text-ink/50">#{r.genderRank} {g}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* EVENT ALTI */}
        {alti.length > 0 && (
          <section className="mt-10">
            <p className="eyebrow">Event ALTI Probolinggo</p>
            <h2 className="mt-1 text-3xl font-bold">Hasil di event ALTI</h2>
            <ul className="mt-4 space-y-2">
              {alti.map((r) => (
                <li key={`${r.eventSlug}-${r.bib}`}>
                  <Link href={`/event/${r.eventSlug}/hasil/${r.bib}`} className="card flex flex-wrap items-center gap-4 p-4 hover:border-dusk/30">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{r.eventTitle}</span>
                      <span className="block text-xs text-ink/55">
                        {r.date ? tanggal(r.date) : ""} · {r.category} · BIB {r.bib}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="block font-mono font-semibold">{r.time ?? statusLabelResult[r.status]}</span>
                      {r.genderRank && <span className="block text-xs text-ink/50">#{r.genderRank} {g}</span>}
                    </span>
                    <span className="text-sm font-semibold text-ember">🏅 Sertifikat →</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="mt-10 text-center text-xs text-ink/45">
          {t?.updatedAt ? `Data ITRA diperbarui ${tanggal(t.updatedAt)}. ` : ""}
          Sumber poin, peringkat & riwayat race: ITRA (itra.run).
          {a.itraId && (
            <>
              {" "}
              <a href={itraUrl(a.itraId)} target="_blank" rel="noreferrer" className="underline hover:text-ink">Lihat profil asli di ITRA</a>.
            </>
          )}
        </p>
      </div>
    </>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card p-4">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-ink/50">{label}</div>
      <div className="font-display mt-1 text-3xl font-bold leading-none">{value}</div>
      {sub && <div className="mt-1 text-xs text-ink/50">{sub}</div>}
    </div>
  );
}
