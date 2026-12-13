import { resultsOfficial, type EventItem } from "@/content/site";
import type { RaceStatus, Registration, TimingRecord } from "@/lib/db/types";

export type ResultStatus = "FINISHED" | "OVER_COT" | "RACING" | "NOT_STARTED" | RaceStatus;

export type RunnerResult = {
  code: string;
  bib: string;
  name: string;
  gender: "L" | "P";
  city: string;
  community: string;
  categoryId: string;
  categoryName: string;
  status: ResultStatus;
  startMs: number | null;
  finishMs: number | null;
  /** waktu tempuh (ms) */
  chipMs: number | null;
  splits: Record<string, number | null>; // checkpoint id → waktu tempuh (ms) sejak start
  rank: number | null; // peringkat kategori (resmi, hanya yang FINISHED)
  /** posisi sementara di kategori: finished + over COT + di jalur (untuk kolom # saat race berjalan) */
  position: number | null;
  genderRank: number | null;
  paceSecPerKm: number | null;
  distanceKm: number;
};

export const statusLabelResult: Record<ResultStatus, string> = {
  FINISHED: "FINISHED",
  OVER_COT: "OVER COT",
  RACING: "DI JALUR",
  NOT_STARTED: "BELUM START",
  DNF: "DNF",
  DNS: "DNS",
  DQ: "DQ",
};

export function formatDuration(ms: number | null | undefined) {
  if (ms === null || ms === undefined || ms < 0) return "--:--:--";
  const t = Math.floor(ms / 1000);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function formatPace(sec: number | null) {
  if (!sec || !Number.isFinite(sec)) return "-";
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}/km`;
}

export function formatClock(ms: number | null | undefined) {
  if (!ms) return "-";
  return new Date(ms).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Asia/Jakarta" });
}

/** Waktu gun start per kategori (atau "*" untuk semua) — ambil catatan gun TERAKHIR (bisa dikoreksi ulang) */
export function gunTimes(records: TimingRecord[]) {
  const out: Record<string, number> = {};
  const guns = records.filter((r) => r.point === "gun").sort((a, b) => a.created_at.localeCompare(b.created_at));
  for (const r of guns) out[r.bib] = r.time_ms;
  return out;
}

/**
 * Waktu per BIB per titik:
 * - kalau ada input manual admin → pakai input manual TERBARU (koreksi)
 * - kalau tidak → pakai hasil scan PALING AWAL
 */
export function pointTimes(records: TimingRecord[]) {
  const scan = new Map<string, number>();
  const manual = new Map<string, { t: number; at: string }>();
  for (const r of records) {
    if (r.point === "gun") continue;
    const key = `${r.bib}|${r.point}`;
    if (r.source === "manual") {
      const prev = manual.get(key);
      if (!prev || r.created_at > prev.at) manual.set(key, { t: r.time_ms, at: r.created_at });
    } else {
      const prev = scan.get(key);
      if (prev === undefined || r.time_ms < prev) scan.set(key, r.time_ms);
    }
  }
  const out = new Map<string, Map<string, number>>();
  for (const key of new Set([...scan.keys(), ...manual.keys()])) {
    const [bib, point] = [key.slice(0, key.indexOf("|")), key.slice(key.indexOf("|") + 1)];
    const m = out.get(bib) ?? new Map<string, number>();
    m.set(point, manual.get(key)?.t ?? scan.get(key)!);
    out.set(bib, m);
  }
  return out;
}

export function computeResults(event: EventItem, regs: Registration[], records: TimingRecord[]): RunnerResult[] {
  const official = resultsOfficial(event);
  const guns = gunTimes(records);
  const cps = event.timing?.checkpoints ?? [];

  const byBib = pointTimes(records);

  const list: RunnerResult[] = regs
    .filter((r) => r.status === "paid" && r.bib)
    .map((r) => {
      const cat = event.categories.find((c) => c.id === r.category_id);
      const t = byBib.get(r.bib!) ?? new Map<string, number>();
      const gun = guns[r.category_id] ?? guns["*"] ?? null;
      const startMs = t.get("start") ?? gun;
      const finishMs = t.get("finish") ?? null;
      const chipMs = startMs !== null && finishMs !== null && finishMs > startMs ? finishMs - startMs : null;
      const splits: Record<string, number | null> = {};
      for (const c of cps) {
        const v = t.get(`cp:${c.id}`);
        splits[c.id] = v !== undefined && startMs !== null ? v - startMs : null;
      }
      let status: ResultStatus;
      if (r.race_status) status = r.race_status;
      else if (chipMs !== null) {
        const cot = (cat?.cutoffHours ?? 0) * 3600_000;
        status = cot > 0 && chipMs > cot ? "OVER_COT" : "FINISHED";
      } else if (startMs === null) status = official ? "DNS" : "NOT_STARTED";
      else status = official ? "DNF" : "RACING";

      const distanceKm = cat?.distanceKm ?? 0;
      return {
        code: r.code,
        bib: r.bib!,
        name: r.full_name,
        gender: r.gender,
        city: r.city,
        community: r.community,
        categoryId: r.category_id,
        categoryName: cat?.name ?? r.category_id,
        status,
        startMs,
        finishMs,
        chipMs,
        splits,
        rank: null,
        position: null,
        genderRank: null,
        paceSecPerKm: chipMs && distanceKm ? chipMs / 1000 / distanceKm : null,
        distanceKm,
      };
    });

  // urutan: finished (waktu tercepat) → over COT → di jalur (checkpoint terjauh dulu) → lainnya
  const order: Record<ResultStatus, number> = { FINISHED: 0, OVER_COT: 1, RACING: 2, NOT_STARTED: 3, DNF: 4, DQ: 5, DNS: 6 };
  // posisi di jalur: CP terjauh (urutan rute) yang sudah dilewati + waktu tempuh saat sampai di CP itu
  const furthest = (r: RunnerResult) => {
    for (let i = cps.length - 1; i >= 0; i--) {
      const v = r.splits[cps[i].id];
      if (v !== null && v !== undefined) return { idx: i, ms: v };
    }
    return { idx: -1, ms: Infinity };
  };
  const pos = new Map(list.map((r) => [r.code, furthest(r)]));
  list.sort((a, b) => {
    const pa = pos.get(a.code)!;
    const pb = pos.get(b.code)!;
    return (
      order[a.status] - order[b.status] ||
      (a.chipMs ?? Infinity) - (b.chipMs ?? Infinity) ||
      pb.idx - pa.idx || // CP lebih jauh di atas
      pa.ms - pb.ms || // CP sama → yang lebih dulu sampai di atas
      a.bib.localeCompare(b.bib)
    );
  });

  for (const cat of event.categories) {
    let rank = 0;
    let pos = 0;
    const g: Record<string, number> = { L: 0, P: 0 };
    for (const r of list) {
      if (r.categoryId !== cat.id) continue;
      if (r.status === "FINISHED" || r.status === "OVER_COT" || r.status === "RACING") r.position = ++pos;
      if (r.status !== "FINISHED") continue;
      r.rank = ++rank;
      r.genderRank = ++g[r.gender];
    }
  }
  return list;
}
