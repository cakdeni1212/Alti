import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import { getPublicEvents } from "@/lib/events";
import { computeResults, formatDuration, type ResultStatus } from "@/lib/results";
import { resultsVisible } from "@/content/site";
import { normalizePhone } from "@/lib/format";
import { byPi, slugify, toPublic, type Athlete, type ItraData, type ItraResult, type PublicAthlete } from "@/lib/athlete";

export const getAthletes = cache(async (): Promise<Athlete[]> => {
  try {
    return await db.listAthletes();
  } catch {
    // tabel belum dibuat → anggap kosong supaya website tetap jalan
    return [];
  }
});

/** Atlet yang tampil di website, urut poin ITRA tertinggi (tanpa data privat) */
export async function getPublicAthletes(): Promise<PublicAthlete[]> {
  return (await getAthletes()).filter((a) => a.published).map(toPublic).sort(byPi);
}

export async function uniqueSlug(name: string, except?: string) {
  const base = slugify(name);
  // "daftar" & "baru" dipakai sebagai alamat halaman
  const taken = new Set(["daftar", "baru", ...(await getAthletes()).map((a) => a.slug).filter((s) => s !== except)]);
  let s = base;
  for (let i = 2; taken.has(s); i++) s = `${base}-${i}`;
  return s;
}

export type AltiResult = {
  eventSlug: string;
  eventTitle: string;
  date: string | null;
  category: string;
  bib: string;
  status: ResultStatus;
  time: string | null;
  rank: number | null;
  genderRank: number | null;
};

/** Hasil lomba event ALTI milik atlet (dicocokkan lewat nomor WA atau nama lengkap) */
export async function altiResultsFor(a: Athlete): Promise<AltiResult[]> {
  const phone = a.phone ? normalizePhone(a.phone) : "";
  const name = a.name.trim().toLowerCase();
  const out: AltiResult[] = [];
  for (const e of await getPublicEvents()) {
    if (!resultsVisible(e)) continue;
    const [regs, recs] = await Promise.all([db.list(e.slug), db.listTiming(e.slug)]);
    const mine = new Set(
      regs
        .filter((r) => r.status === "paid" && ((phone && normalizePhone(r.phone) === phone) || r.full_name.trim().toLowerCase() === name))
        .map((r) => r.code),
    );
    if (!mine.size) continue;
    for (const r of computeResults(e, regs, recs)) {
      if (!mine.has(r.code)) continue;
      out.push({
        eventSlug: e.slug,
        eventTitle: e.title,
        date: e.date,
        category: r.categoryName,
        bib: r.bib,
        status: r.status,
        time: r.chipMs ? formatDuration(r.chipMs) : null,
        rank: r.rank,
        genderRank: r.genderRank,
      });
    }
  }
  return out.sort((x, y) => (y.date ?? "").localeCompare(x.date ?? ""));
}

/* ---------------- validasi input admin ---------------- */

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const num = (v: unknown, lo: number, hi: number) => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v.replace(/[,\s]/g, "")) : NaN;
  return Number.isFinite(n) && n >= lo && n <= hi ? n : undefined;
};
const rank = (v: unknown) => {
  const o = (v ?? {}) as Record<string, unknown>;
  const r = num(o.rank, 1, 10_000_000);
  if (!r) return undefined;
  const of = num(o.of, 1, 100_000_000);
  return { rank: Math.round(r), ...(of ? { of: Math.round(of) } : {}) };
};

function cleanResults(v: unknown): ItraResult[] {
  return (Array.isArray(v) ? v : [])
    .slice(0, 400)
    .map((x) => {
      const o = (x ?? {}) as Record<string, unknown>;
      const date = str(o.date, 10);
      const race = str(o.race, 160);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !race) return null;
      const time = str(o.time, 12);
      const r: ItraResult = { date, race };
      const cat = str(o.category, 40);
      if (cat) r.category = cat;
      const d = num(o.distanceKm, 0, 2000);
      if (d !== undefined) r.distanceKm = d;
      const el = num(o.elevationM, 0, 100_000);
      if (el !== undefined) r.elevationM = Math.round(el);
      const g = num(o.genderRank, 1, 100_000);
      if (g) r.genderRank = Math.round(g);
      if (/^\d{1,3}:\d{2}:\d{2}$/.test(time)) r.time = time;
      else if (o.dnf === true) r.dnf = true;
      return r;
    })
    .filter((r): r is ItraResult => r !== null);
}

export function cleanItra(v: unknown): ItraData | undefined {
  if (!v || typeof v !== "object") return undefined;
  const o = v as Record<string, unknown>;
  const pi = num(o.pi, 0, 1000);
  const cont = rank(o.rankContinent);
  const d: ItraData = {
    results: cleanResults(o.results),
    ...(pi !== undefined ? { pi: Math.round(pi) } : {}),
    ...(str(o.level, 40) ? { level: str(o.level, 40) } : {}),
    ...(str(o.ageCategory, 30) ? { ageCategory: str(o.ageCategory, 30) } : {}),
    ...(rank(o.rankNational) ? { rankNational: rank(o.rankNational) } : {}),
    ...(cont ? { rankContinent: { ...cont, ...(str((o.rankContinent as Record<string, unknown>)?.name, 30) ? { name: str((o.rankContinent as Record<string, unknown>).name, 30) } : {}) } } : {}),
    ...(rank(o.rankWorld) ? { rankWorld: rank(o.rankWorld) } : {}),
    ...(num(o.worldTop, 0, 100) !== undefined ? { worldTop: num(o.worldTop, 0, 100) } : {}),
    ...(num(o.finishedRaces, 0, 100_000) !== undefined ? { finishedRaces: Math.round(num(o.finishedRaces, 0, 100_000)!) } : {}),
    ...(num(o.totalDistanceKm, 0, 1_000_000) !== undefined ? { totalDistanceKm: num(o.totalDistanceKm, 0, 1_000_000) } : {}),
    ...(num(o.totalElevationM, 0, 100_000_000) !== undefined ? { totalElevationM: Math.round(num(o.totalElevationM, 0, 100_000_000)!) } : {}),
    ...(/^\d+:\d{2}:\d{2}$/.test(str(o.totalTime, 16)) ? { totalTime: str(o.totalTime, 16) } : {}),
    ...(typeof o.updatedAt === "string" && !Number.isNaN(Date.parse(o.updatedAt)) ? { updatedAt: o.updatedAt } : {}),
  };
  const empty = d.pi === undefined && !d.results.length && !d.rankNational && d.finishedRaces === undefined;
  return empty ? undefined : d;
}

export function cleanAthleteInput(raw: Record<string, unknown>) {
  const errors: string[] = [];
  const name = str(raw.name, 80);
  if (!name) errors.push("Nama atlet wajib diisi.");
  const gender = raw.gender === "P" ? "P" : raw.gender === "L" ? "L" : null;
  if (!gender) errors.push("Pilih jenis kelamin.");
  const by = num(raw.birthYear, 1930, new Date().getFullYear());
  if (str(raw.birthYear, 6) && by === undefined) errors.push("Tahun lahir belum benar (mis. 1995).");
  const itraId = str(raw.itraId, 20).replace(/^ITRA-?/i, "");
  if (itraId && !/^\d{3,10}$/.test(itraId)) errors.push("ITRA ID hanya angka, mis. 2485569 (boleh ditulis ITRA-2485569).");
  const phoneRaw = str(raw.phone, 30);
  const phone = phoneRaw ? normalizePhone(phoneRaw) : "";
  if (phoneRaw && !/^\d{9,15}$/.test(phone)) errors.push("Nomor WA belum benar.");
  const photo = str(raw.photo, 300);
  return {
    errors,
    value: {
      name,
      gender: (gender ?? "L") as "L" | "P",
      ...(by !== undefined ? { birthYear: Math.round(by) } : {}),
      city: str(raw.city, 80),
      community: str(raw.community, 80),
      ...(/^(\/|https:\/\/)/.test(photo) ? { photo } : {}),
      ...(str(raw.bio, 1000) ? { bio: str(raw.bio, 1000) } : {}),
      ...(itraId ? { itraId } : {}),
      ...(phone ? { phone } : {}),
      ...(str(raw.note, 1000) ? { note: str(raw.note, 1000) } : {}),
      published: raw.published === true,
      itra: cleanItra(raw.itra),
    },
  };
}
