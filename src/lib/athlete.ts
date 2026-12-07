/**
 * Data atlet ALTI Kab. Probolinggo (aman dipakai di client & server).
 * Data ITRA diisi dari teks profil ITRA yang ditempel admin/atlet, bukan diambil otomatis.
 */

export type ItraResult = {
  /** YYYY-MM-DD */
  date: string;
  race: string;
  /** mis. 50K, 100K, Half Marathon */
  category?: string;
  distanceKm?: number;
  elevationM?: number;
  /** peringkat gender (kosong kalau tidak ada / DNF) */
  genderRank?: number;
  /** h:mm:ss */
  time?: string;
  dnf?: boolean;
};

export type ItraRank = { rank: number; of?: number };

export type ItraData = {
  pi?: number;
  /** mis. "Advanced 2" */
  level?: string;
  ageCategory?: string;
  rankNational?: ItraRank;
  rankContinent?: ItraRank & { name?: string };
  rankWorld?: ItraRank;
  /** persen teratas dunia */
  worldTop?: number;
  finishedRaces?: number;
  totalDistanceKm?: number;
  totalElevationM?: number;
  totalTime?: string;
  results: ItraResult[];
  /** ISO, kapan data ITRA terakhir diperbarui */
  updatedAt?: string;
};

export type Athlete = {
  slug: string;
  name: string;
  gender: "L" | "P";
  birthYear?: number;
  /** kecamatan / kota asal */
  city: string;
  community: string;
  photo?: string;
  bio?: string;
  /** angka saja, tanpa "ITRA-" */
  itraId?: string;
  itra?: ItraData;
  /** Tampil di website publik (false = disembunyikan, mis. belum minta izin) */
  published: boolean;
  /**
   * PRIVAT — tidak pernah dikirim ke halaman publik.
   * Untuk mencocokkan hasil lomba event ALTI (nomor WA saat daftar).
   */
  phone?: string;
  /** Catatan internal admin */
  note?: string;
  /** "form" = didaftarkan sendiri oleh atlet lewat /atlet/daftar */
  source?: "form";
  /** true = kiriman atlet yang belum diproses admin (belum tempel ITRA / belum ditampilkan) */
  pending?: boolean;
  /** Waktu atlet menyetujui profilnya ditampilkan di website */
  consentAt?: string;
  createdAt: string;
  updatedAt: string;
};

/** Versi publik: tanpa nomor HP & catatan admin */
export type PublicAthlete = Omit<Athlete, "phone" | "note" | "consentAt" | "pending">;
export function toPublic(a: Athlete): PublicAthlete {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { phone, note, consentAt, pending, ...rest } = a;
  return rest;
}

export const itraUrl = (id: string) => `https://itra.run/RunnerSpace/Runner/${id}`;

/** Data ITRA dianggap basi setelah 30 hari */
export const STALE_DAYS = 30;
export function isStale(a: Athlete, now = Date.now()) {
  const t = a.itra?.updatedAt ? Date.parse(a.itra.updatedAt) : NaN;
  return !a.itraId ? false : !Number.isFinite(t) || now - t > STALE_DAYS * 86400_000;
}

/** Urut: poin ITRA tertinggi, lalu nama */
export function byPi(a: PublicAthlete, b: PublicAthlete) {
  return (b.itra?.pi ?? -1) - (a.itra?.pi ?? -1) || a.name.localeCompare(b.name);
}

export function slugify(name: string) {
  return (
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "atlet"
  );
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase() || "?";

export const fmtNum = (n?: number) => (n === undefined ? "–" : n.toLocaleString("id-ID"));
