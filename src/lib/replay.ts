import type { EventItem } from "@/content/site";
import type { RunnerResult } from "@/lib/results";

/** Satu pelari di race replay: titik-titik (km, jam) yang benar-benar tercatat */
export type ReplayRunner = {
  bib: string;
  name: string;
  gender: "L" | "P";
  cat: string;
  status: RunnerResult["status"];
  rank: number | null;
  genderRank: number | null;
  chipMs: number | null;
  /** [km di kategori, jam (epoch ms)] urut waktu */
  pts: [number, number][];
  finished: boolean;
};

export type ReplayData = {
  title: string;
  dateLabel: string;
  categories: { id: string; name: string; distanceKm: number }[];
  checkpoints: { name: string; km: number }[];
  runners: ReplayRunner[];
};

const km = (s?: string) => {
  const n = parseFloat((s ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

/** Data replay dari hasil lomba (hanya yang pernah start; DNS/belum start tidak ikut) */
export function buildReplay(event: EventItem, results: RunnerResult[]): ReplayData {
  const cps = (event.timing?.checkpoints ?? []).map((c) => ({ id: c.id, name: c.name, km: km(c.km) }));
  const runners: ReplayRunner[] = [];
  for (const r of results) {
    if (r.startMs === null || r.status === "DNS" || r.status === "NOT_STARTED" || r.status === "DQ") continue;
    const pts: [number, number][] = [[0, r.startMs]];
    for (const c of cps) {
      const s = r.splits[c.id];
      if (s !== null && s !== undefined && c.km !== null) pts.push([c.km, r.startMs + s]);
    }
    const finished = r.finishMs !== null && (r.status === "FINISHED" || r.status === "OVER_COT");
    if (finished) pts.push([r.distanceKm, r.finishMs!]);
    // buang titik yang mundur (salah scan) supaya animasi tidak lompat balik
    const clean = pts.filter((p, i) => i === 0 || (p[1] >= pts[i - 1][1] && p[0] >= pts[i - 1][0])).sort((a, b) => a[1] - b[1]);
    runners.push({
      bib: r.bib,
      name: r.name,
      gender: r.gender,
      cat: r.categoryId,
      status: r.status,
      rank: r.rank,
      genderRank: r.genderRank,
      chipMs: r.chipMs,
      pts: clean,
      finished,
    });
  }
  return {
    title: event.title,
    dateLabel: event.dateLabel,
    categories: event.categories.map((c) => ({ id: c.id, name: c.name, distanceKm: c.distanceKm })),
    checkpoints: cps.filter((c) => c.km !== null).map((c) => ({ name: c.name, km: c.km! })),
    runners,
  };
}
