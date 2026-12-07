"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { fmtNum, initials, type PublicAthlete } from "@/lib/athlete";

export function AthleteCard({ a, rank }: { a: PublicAthlete; rank?: number }) {
  return (
    <Link
      href={`/atlet/${a.slug}`}
      className="card group flex items-center gap-4 p-4 transition hover:border-dusk/30 hover:shadow-lg hover:shadow-dusk/5"
    >
      {rank !== undefined && <span className="font-display w-7 shrink-0 text-center text-xl font-bold text-ink/35">{rank}</span>}
      <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-kaldera font-display text-lg font-bold text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {a.photo ? <img src={a.photo} alt="" className="h-full w-full object-cover" /> : initials(a.name)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold group-hover:underline">{a.name}</span>
        <span className="block truncate text-xs text-ink/55">
          {a.gender === "L" ? "Putra" : "Putri"}
          {a.community ? ` · ${a.community}` : a.city ? ` · ${a.city}` : ""}
        </span>
        {a.itra?.rankNational && <span className="block text-xs text-ink/45">Rank Indonesia #{fmtNum(a.itra.rankNational.rank)}</span>}
      </span>
      <span className="shrink-0 text-right">
        <span className="font-display block text-3xl font-bold leading-none text-ember">{a.itra?.pi ?? "–"}</span>
        <span className="block text-[10px] font-semibold uppercase tracking-wide text-ink/45">{a.itra?.level ?? "Poin ITRA"}</span>
      </span>
    </Link>
  );
}

export function AthleteList({ athletes }: { athletes: PublicAthlete[] }) {
  const [q, setQ] = useState("");
  const [gender, setGender] = useState("");
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return athletes.filter(
      (a) => (!gender || a.gender === gender) && (!s || [a.name, a.community, a.city].some((x) => x.toLowerCase().includes(s))),
    );
  }, [athletes, q, gender]);

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, komunitas, kecamatan…" className="input max-w-sm" aria-label="Cari atlet" />
        <div className="flex gap-1 rounded-full bg-white p-1 ring-1 ring-ink/10">
          {[
            ["", "Semua"],
            ["L", "Putra"],
            ["P", "Putri"],
          ].map(([v, l]) => (
            <button
              key={v}
              type="button"
              onClick={() => setGender(v)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium ${gender === v ? "bg-ink text-white" : "text-ink/65 hover:text-ink"}`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-3 text-xs text-ink/50">Urut dari poin ITRA (Performance Index) tertinggi.</p>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {shown.map((a) => (
          <AthleteCard key={a.slug} a={a} rank={athletes.indexOf(a) + 1} />
        ))}
      </div>
      {shown.length === 0 && <p className="mt-6 text-center text-ink/50">Tidak ada atlet yang cocok.</p>}
    </>
  );
}
