import type { ItraData, ItraRank, ItraResult } from "./athlete";

/**
 * Membaca teks profil ITRA yang disalin dari browser (Pilih semua → Salin → Tempel).
 * Tidak mengambil apa pun dari internet — hanya membaca teks yang ditempel.
 * Format mengikuti halaman profil ITRA berbahasa Inggris (itra.run/RunnerSpace/...).
 */
export type ParsedItra = {
  itraId?: string;
  name?: string;
  gender?: "L" | "P";
  data: Omit<ItraData, "results" | "updatedAt">;
  results: ItraResult[];
  /** daftar bagian yang berhasil dibaca (untuk ditampilkan ke admin) */
  found: string[];
};

const LEVEL = /^(elite|expert|advanced|intermediate|beginner|novice|confirmed)\b/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{1,3}:\d{2}:\d{2}$/;
const STOP =
  /^(ITRA National League|International Runner Insurance|World Runner Ranking|Official ITRA Partners|IMPORTANT LINKS|View more|Load More Results|Upcoming Events)$/i;

const int = (s?: string) => {
  if (!s) return undefined;
  const m = s.replace(/[\s,.]/g, "").match(/^\+?(\d+)/);
  return m ? Number(m[1]) : undefined;
};
const dec = (s?: string) => {
  if (!s) return undefined;
  const m = s.replace(/,/g, "").match(/(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : undefined;
};
const isNum = (s: string) => /^\+?[\d.,]+$/.test(s);

export function parseItraText(text: string): ParsedItra {
  const lines = text
    .replace(/\u00a0/g, " ")
    // teks yang tersalin sebagai markdown: [nama](url) → nama
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .split(/\r?\n|\t/)
    .map((l) => l.trim().replace(/^[*•-]\s+/, "").trim())
    .filter((l) => l && l !== "*");
  const out: ParsedItra = { data: {}, results: [], found: [] };
  const idx = (re: RegExp, from = 0) => {
    for (let i = from; i < lines.length; i++) if (re.test(lines[i])) return i;
    return -1;
  };
  const after = (re: RegExp) => {
    const i = idx(re);
    return i >= 0 ? lines[i + 1] : undefined;
  };

  // identitas
  const idLine = idx(/ITRA ID:?\s*ITRA-\d+/i);
  if (idLine >= 0) {
    out.itraId = lines[idLine].match(/ITRA-(\d+)/i)![1];
    out.found.push("ITRA ID");
    const prev = lines[idLine - 1];
    if (prev && !/^(sign in|EN|FR|ES|ZH)$/i.test(prev)) out.name = prev;
  }
  const g = text.match(/Gender:\s*(Male|Female)/i);
  if (g) out.gender = g[1].toLowerCase() === "male" ? "L" : "P";
  const age = text.match(/Age Category:\s*([^\n\r]+)/i);
  if (age) out.data.ageCategory = age[1].trim();

  // Performance Index + level
  const piHead = idx(/^ITRA Performance Index$/i);
  if (piHead >= 0) {
    for (let i = piHead + 1; i < Math.min(lines.length, piHead + 15); i++) {
      const glued = lines[i].match(/^(\d{1,4})\s*((?:elite|expert|advanced|intermediate|beginner|novice|confirmed)\b.*)$/i);
      if (glued && Number(glued[1]) > 0 && Number(glued[1]) <= 1000) {
        out.data.pi = Number(glued[1]);
        out.data.level = glued[2].trim();
        out.found.push("Performance Index");
        break;
      }
      if (/^\d{1,4}$/.test(lines[i])) {
        const pi = Number(lines[i]);
        if (pi > 0 && pi <= 1000) {
          out.data.pi = pi;
          if (LEVEL.test(lines[i + 1] ?? "")) out.data.level = lines[i + 1];
          out.found.push("Performance Index");
          break;
        }
      }
    }
  }

  // statistik umum
  const fin = int(after(/^Finished Races$/i));
  if (fin !== undefined) out.data.finishedRaces = fin;
  const tt = after(/^Total Race Time$/i);
  if (tt && /^\d+:\d{2}:\d{2}$/.test(tt)) out.data.totalTime = tt;
  const dist = after(/^Total Distance$/i);
  if (dist && /km/i.test(dist)) out.data.totalDistanceKm = dec(dist);
  const elev = after(/^Total Elevation$/i);
  if (elev && /m/i.test(elev)) out.data.totalElevationM = int(elev);
  if (fin !== undefined || out.data.totalDistanceKm !== undefined) out.found.push("Statistik race");

  const top = text.match(/World Top\s*([\d.]+)\s*%/i);
  if (top) out.data.worldTop = Number(top[1]);

  // peringkat: "<judul>" → "Overall (...)" → peringkat → jumlah pelari
  const rankAfter = (head: number): ItraRank | undefined => {
    if (head < 0) return undefined;
    const ov = idx(/^Overall\b/i, head + 1);
    if (ov < 0 || ov > head + 4) return undefined;
    const a = lines[ov + 1];
    const b = lines[ov + 2];
    if (!a || !isNum(a)) return undefined;
    return { rank: int(a)!, ...(b && isNum(b) ? { of: int(b) } : {}) };
  };
  const w = rankAfter(idx(/^World Ranking$/i));
  if (w) out.data.rankWorld = w;
  const contHead = idx(/^Continent Ranking\b/i);
  const c = rankAfter(contHead);
  if (c) out.data.rankContinent = { ...c, name: lines[contHead].match(/\(([^)]+)\)/)?.[1] };
  const n = rankAfter(idx(/^Country Ranking\b/i));
  if (n) out.data.rankNational = n;
  if (w || c || n) out.found.push("Peringkat");

  // hasil race: tiap blok diawali tanggal YYYY-MM-DD
  for (let i = 0; i < lines.length; i++) {
    if (!DATE.test(lines[i])) continue;
    let end = i + 1;
    while (end < lines.length && !DATE.test(lines[end]) && !STOP.test(lines[end])) end++;
    const block = lines.slice(i + 1, end);
    const r = parseBlock(lines[i], block);
    if (r) out.results.push(r);
    i = end - 1;
  }
  if (out.results.length) out.found.push(`${out.results.length} hasil race`);

  return out;
}

const DIST = /([\d.,]+)\s*km\s*\/\s*\+?([\d.,]+)\s*m/i;
const CATEGORY = /^(\d+\s?[KM]|XXS|XS|S|M|L|XL|XXL|Marathon|Half Marathon|Ultra|Sprint|Vertical)$/i;
const SKIP = /^(NATIONAL LEAGUE|Category|Dist(ance)?\/M\+|Gender Ranking|Race Time|Race Score|Endurance Points|[A-Z]{3})$/i;

function parseBlock(date: string, b: string[]): ItraResult | null {
  const at = (re: RegExp) => b.findIndex((l) => re.test(l));
  // jarak bisa satu baris ("102 km / 3160 m+") atau terpecah dua baris di tampilan desktop ("102 km /" lalu "3160 m+")
  let di = b.findIndex((l) => DIST.test(l));
  let distText = di >= 0 ? b[di] : "";
  let distEnd = di;
  if (di < 0) {
    const j = b.findIndex((l, k) => /km\s*\/?$/i.test(l) && DIST.test(`${l} ${b[k + 1] ?? ""}`));
    if (j >= 0) {
      di = j;
      distText = `${b[j]} ${b[j + 1]}`;
      distEnd = j + 1;
    }
  }
  let race: string | undefined;
  let category: string | undefined;
  const ci = at(/^Category$/i);
  if (ci >= 0) {
    // format berlabel (tampilan HP / tab Overview lama)
    category = b[ci + 1];
    race = b[ci + 2];
  } else {
    // format tabel (tampilan desktop): kategori, nama race, liga, negara, jarak, poin, peringkat, waktu, skor
    const head = (di >= 0 ? b.slice(0, di) : b).filter((l) => !SKIP.test(l) && !/^\d+$/.test(l));
    if (head[0] && CATEGORY.test(head[0]) && head.length > 1) {
      category = head[0];
      race = head[1];
    } else race = head.find((l) => !CATEGORY.test(l)) ?? head[0];
  }
  if (!race || DIST.test(race) || /^Dist/i.test(race)) return null;
  const r: ItraResult = { date, race, ...(category ? { category } : {}) };
  if (di >= 0) {
    const d = distText.match(DIST)!;
    r.distanceKm = dec(d[1]);
    r.elevationM = int(d[2]);
  }

  const gi = at(/^Gender Ranking$/i);
  const ti = at(/^Race Time$/i);
  if (gi >= 0 || ti >= 0) {
    if (gi >= 0) {
      const v = b[gi + 1] ?? "";
      if (/^\d+$/.test(v)) r.genderRank = Number(v);
      else if (/^(DNF|DNS|DQ)$/i.test(v)) r.dnf = true;
    }
    if (ti >= 0) {
      const v = b[ti + 1] ?? "";
      if (TIME.test(v)) r.time = v;
      else if (/^(DNF|DNS|DQ)$/i.test(v)) r.dnf = true;
    }
  } else if (di >= 0) {
    // tanpa label: setelah jarak → poin endurance, peringkat gender, waktu, skor
    const tail = b.slice(distEnd + 1);
    const t = tail.findIndex((l) => TIME.test(l));
    if (t >= 0) {
      r.time = tail[t];
      const rank = tail[t - 1];
      if (t >= 2 && rank && /^\d+$/.test(rank)) r.genderRank = Number(rank);
    } else if (tail.some((l) => /^(DNF|DNS|DQ)$/i.test(l))) r.dnf = true;
  }
  if (r.time) delete r.dnf;
  return r;
}

/** Gabungkan hasil lama & baru (tempel berkali-kali tidak membuat dobel). Terbaru di atas. */
export function mergeResults(old: ItraResult[], add: ItraResult[]): ItraResult[] {
  const key = (r: ItraResult) => `${r.date}|${r.race.toLowerCase().replace(/\s+/g, " ")}`;
  // buang baris lama yang salah baca (tanpa jarak) bila tanggal yang sama kini terbaca lengkap
  const fresh = new Set(add.filter((r) => r.distanceKm !== undefined).map((r) => r.date));
  const kept = old.filter((r) => !(fresh.has(r.date) && r.distanceKm === undefined));
  const map = new Map(kept.map((r) => [key(r), r]));
  for (const r of add) map.set(key(r), { ...map.get(key(r)), ...r });
  return [...map.values()].sort((a, b) => b.date.localeCompare(a.date) || a.race.localeCompare(b.race));
}
