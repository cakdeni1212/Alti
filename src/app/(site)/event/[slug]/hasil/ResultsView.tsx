"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { formatDuration, formatPace, statusLabelResult, type ResultStatus, type RunnerResult } from "@/lib/results";

type R = Omit<RunnerResult, "code">;

const statusCls: Record<ResultStatus, string> = {
  FINISHED: "bg-emerald-400 text-emerald-950",
  OVER_COT: "bg-amber-300 text-amber-950",
  RACING: "bg-sky-300 text-sky-950",
  NOT_STARTED: "bg-ink/10 text-ink/60",
  DNF: "bg-red-200 text-red-900",
  DNS: "bg-ink/15 text-ink/70",
  DQ: "bg-red-300 text-red-950",
};

const medal = ["bg-amber-300 text-amber-950", "bg-zinc-200 text-zinc-800", "bg-orange-300 text-orange-950"];

type Props = {
  slug: string;
  replay?: boolean;
  live: boolean;
  categories: { id: string; name: string }[];
  checkpoints: { id: string; name: string; km?: string }[];
  results: R[];
};

export function ResultsView({ slug, replay, live, categories, checkpoints, results }: Props) {
  const router = useRouter();
  const [cat, setCat] = useState(categories[0]?.id ?? "");
  const [q, setQ] = useState("");
  const [gender, setGender] = useState("");
  const [status, setStatus] = useState("");
  const [open, setOpen] = useState<R | null>(null);
  const [page, setPage] = useState(1);
  const PER = 50;

  // hasil live: segarkan otomatis
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => router.refresh(), 20000);
    return () => clearInterval(t);
  }, [live, router]);

  const inCat = useMemo(() => results.filter((r) => r.categoryId === cat), [results, cat]);
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return inCat.filter(
      (r) =>
        (!gender || r.gender === gender) &&
        (!status || r.status === status) &&
        (!s || r.name.toLowerCase().includes(s) || r.bib.toLowerCase().includes(s)),
    );
  }, [inCat, q, gender, status]);

  const count = (s: ResultStatus) => inCat.filter((r) => r.status === s).length;
  const finishedCount = inCat.filter((r) => r.rank).length;
  const finishedBy = { L: inCat.filter((r) => r.rank && r.gender === "L").length, P: inCat.filter((r) => r.rank && r.gender === "P").length };
  const podium = (g: "L" | "P") => inCat.filter((r) => r.gender === g && r.genderRank && r.genderRank <= 3);
  const shown = filtered.slice(0, page * PER);

  return (
    <div className="mx-auto max-w-5xl px-5 py-8">
      {categories.length > 1 && (
        <div className="mb-5 flex flex-wrap gap-2">
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => { setCat(c.id); setPage(1); }}
              className={`chip px-4 py-2 text-sm ${cat === c.id ? "bg-ember text-white" : "bg-white text-ink/70 ring-1 ring-ink/10"}`}
            >
              🏆 {c.name} <span className="rounded-full bg-black/15 px-2">{results.filter((r) => r.categoryId === c.id).length}</span>
            </button>
          ))}
        </div>
      )}

      {/* PODIUM */}
      {(podium("L").length > 0 || podium("P").length > 0) && (
        <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {(["L", "P"] as const).map((g) =>
            podium(g).length === 0 ? null : (
              <div key={g} className="card min-w-0 p-4 sm:p-5">
                <div className="eyebrow">Juara {g === "L" ? "Putra" : "Putri"}</div>
                <ol className="mt-3 space-y-2">
                  {podium(g).map((r) => (
                    <li key={r.bib}>
                      <button onClick={() => setOpen(r)} className="flex w-full min-w-0 items-center gap-3 rounded-xl p-2 text-left hover:bg-sand">
                        <span className={`font-display flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-lg font-bold ${medal[(r.genderRank ?? 1) - 1]}`}>{r.genderRank}</span>
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 block break-words font-semibold leading-snug">{r.name}</span>
                          <span className="text-xs text-ink/55">BIB {r.bib}</span>
                        </span>
                        <span className="shrink-0 font-mono text-sm font-semibold sm:text-base">{formatDuration(r.chipMs)}</span>
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
            ),
          )}
        </div>
      )}

      {/* FILTER */}
      <div className="grid gap-3 sm:grid-cols-[1fr_160px_180px]">
        <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Cari nama atau BIB…" className="input" />
        <select value={gender} onChange={(e) => setGender(e.target.value)} className="input">
          <option value="">Semua gender</option>
          <option value="L">Putra</option>
          <option value="P">Putri</option>
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="input">
          <option value="">Semua status</option>
          {(["FINISHED", "RACING", "OVER_COT", "DNF", "DQ", "DNS", "NOT_STARTED"] as ResultStatus[]).map((s) => (
            <option key={s} value={s}>{statusLabelResult[s]}</option>
          ))}
        </select>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <span><b className="text-emerald-700">●</b> Finished {count("FINISHED")}</span>
        {live && <span><b className="text-sky-600">●</b> Di jalur {count("RACING")}</span>}
        {count("OVER_COT") > 0 && <span><b className="text-amber-600">●</b> Over COT {count("OVER_COT")}</span>}
        <span><b className="text-red-600">●</b> DNF {count("DNF")}</span>
        <span><b className="text-ink/40">●</b> DNS {count("DNS")}</span>
        <span className="text-ink/60">Total {inCat.length}</span>
      </div>

      {/* DAFTAR */}
      <ul className="mt-4 space-y-2">
        {filtered.length === 0 && <li className="card p-8 text-center text-ink/55">Tidak ada peserta yang cocok.</li>}
        {shown.map((r) => (
          <li key={r.bib}>
            <button onClick={() => setOpen(r)} className={`card flex w-full items-center gap-4 p-4 text-left transition hover:border-ink/25 ${r.rank && r.rank <= 3 ? "bg-amber-50/60" : ""}`}>
              <span className={`font-display flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl font-bold ${r.rank && r.rank <= 3 ? medal[r.rank - 1] : "bg-sand text-ink/60"}`}>
                {r.rank ?? r.position ?? "–"}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold uppercase">{r.name}</span>
                <span className="text-xs text-ink/55">
                  BIB {r.bib} · {r.gender === "L" ? "Putra" : "Putri"}{r.genderRank ? ` #${r.genderRank}` : ""}{r.community ? ` · ${r.community}` : ""}
                </span>
              </span>
              <span className="text-right">
                <span className="block font-mono text-lg font-semibold">{r.chipMs ? formatDuration(r.chipMs) : r.status === "RACING" ? lastCp(r, checkpoints) : ""}</span>
                <span className={`chip mt-1 ${statusCls[r.status]}`}>{statusLabelResult[r.status]}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {shown.length < filtered.length && (
        <button onClick={() => setPage((p) => p + 1)} className="btn-ghost mt-4 w-full">Tampilkan lebih banyak ({filtered.length - shown.length} lagi)</button>
      )}
      {live && <p className="mt-4 text-center text-xs text-ink/45">Hasil sementara · diperbarui otomatis tiap 20 detik</p>}

      {/* DETAIL */}
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" onClick={() => setOpen(null)}>
          <div className="w-full max-w-lg rounded-t-3xl bg-white p-6 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-3xl font-bold uppercase leading-tight">{open.name}</h2>
                <p className="text-sm text-ink/60">BIB {open.bib} · {open.categoryName} · {open.gender === "L" ? "Putra" : "Putri"}</p>
              </div>
              <span className={`chip shrink-0 ${statusCls[open.status]}`}>{statusLabelResult[open.status]}</span>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2 text-center">
              <Stat label="Overall rank" value={open.rank ? `${open.rank}` : "–"} sub={open.rank ? `dari ${finishedCount} finisher` : "belum finish"} />
              <Stat
                label="Gender rank"
                value={open.genderRank ? `${open.genderRank}` : "–"}
                sub={open.genderRank ? `${open.gender === "L" ? "putra" : "putri"} · dari ${finishedBy[open.gender]}` : open.gender === "L" ? "putra" : "putri"}
              />
              <Stat label="Waktu" value={formatDuration(open.chipMs)} />
              <Stat label="Pace" value={formatPace(open.paceSecPerKm)} />
            </div>
            {checkpoints.length > 0 && (
              <ol className="mt-5 space-y-2 text-sm">
                {checkpoints.map((c) => (
                  <li key={c.id} className="flex justify-between border-b border-ink/5 pb-2">
                    <span>{c.name}{c.km ? <span className="text-ink/45"> · KM {c.km}</span> : null}</span>
                    <span className="font-mono">{formatDuration(open.splits[c.id])}</span>
                  </li>
                ))}
                <li className="flex justify-between font-semibold">
                  <span>Finish <span className="font-normal text-ink/45">· {open.distanceKm} km</span></span>
                  <span className="font-mono">{formatDuration(open.chipMs)}</span>
                </li>
              </ol>
            )}
            <div className="mt-6 flex gap-2">
              <button
                onClick={async () => {
                  const url = `${location.origin}/event/${slug}/hasil/${open.bib}`;
                  const text = `${open.name} — ${open.categoryName} ${formatDuration(open.chipMs)}${open.rank ? ` (peringkat ${open.rank})` : ""}`;
                  if (navigator.share) await navigator.share({ title: text, url }).catch(() => {});
                  else { await navigator.clipboard.writeText(`${text} ${url}`); alert("Link disalin"); }
                }}
                className="btn-ghost flex-1"
              >
                Bagikan
              </button>
              {(open.status === "FINISHED" || open.status === "OVER_COT" || open.status === "DNF") && (
                <Link href={`/event/${slug}/hasil/${open.bib}`} className="btn-primary flex-1">🏅 Sertifikat</Link>
              )}
            </div>
            {replay && open.status !== "DNS" && open.status !== "NOT_STARTED" && (
              <Link href={`/event/${slug}/replay?bib=${open.bib}`} className="btn-ghost mt-2 w-full">▶ Lihat replay saya</Link>
            )}
            <button onClick={() => setOpen(null)} className="mt-3 w-full text-sm text-ink/50">Tutup</button>
          </div>
        </div>
      )}
    </div>
  );
}

function lastCp(r: R, cps: { id: string; name: string }[]) {
  const passed = cps.filter((c) => r.splits[c.id] !== null);
  return passed.length ? `CP ${passed[passed.length - 1].name}` : "";
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-sand px-3 py-3">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-ink/50">{label}</div>
      <div className="font-display mt-1 text-2xl font-bold">{value}</div>
      {sub && <div className="text-xs text-ink/50">{sub}</div>}
    </div>
  );
}
