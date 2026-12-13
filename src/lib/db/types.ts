import type { EventItem, OrgProfile, PaymentInfo } from "@/content/site";
import type { Athlete } from "@/lib/athlete";
import type { Transaction } from "@/lib/finance";

export type RegStatus = "pending" | "uploaded" | "paid" | "rejected" | "waitlist";

/** Status lomba yang ditetapkan panitia (null = otomatis dari catatan waktu) */
export type RaceStatus = "DNF" | "DNS" | "DQ";

export type TimingPoint = "gun" | "start" | "finish" | `cp:${string}`;

export type TimingRecord = {
  id: string;
  event_slug: string;
  /** Nomor BIB; untuk "gun" berisi id kategori atau "*" (semua kategori) */
  bib: string;
  point: TimingPoint;
  /** epoch milidetik */
  time_ms: number;
  source: "scan" | "manual" | "gun";
  device: string;
  /** id unik dari perangkat — mencegah data dobel saat sinkron ulang */
  client_id: string;
  created_at: string;
};

export type NewTiming = Omit<TimingRecord, "id" | "created_at">;

/** Kunci di `answers`: riwayat edit data oleh admin (JSON, hanya untuk admin) */
export const EDIT_LOG_KEY = "_riwayat_edit";
export type EditLogEntry = { at: string; reason: string; changes: { field: string; from: string; to: string }[] };

/** Kunci di `answers`: waktu panitia menawarkan slot ke peserta waiting list */
export const OFFERED_KEY = "_ditawarkan";

export const statusLabel: Record<RegStatus, string> = {
  pending: "Menunggu pembayaran",
  uploaded: "Menunggu verifikasi",
  paid: "Lunas / Terverifikasi",
  rejected: "Ditolak",
  waitlist: "Waiting list",
};

export type Registration = {
  id: string;
  code: string;
  event_slug: string;
  category_id: string;
  full_name: string;
  bib_name: string;
  gender: "L" | "P";
  birth_date: string;
  email: string;
  phone: string;
  city: string;
  community: string;
  jersey_size: string;
  blood_type: string;
  medical_notes: string;
  emergency_name: string;
  emergency_phone: string;
  emergency_relation: string;
  /** Jawaban pertanyaan tambahan per event: { [field id]: jawaban } */
  answers: Record<string, string>;
  bib: string | null;
  race_status: RaceStatus | null;
  price: number;
  unique_code: number;
  amount: number;
  status: RegStatus;
  proof_path: string | null;
  proof_uploaded_at: string | null;
  admin_note: string;
  verified_at: string | null;
  created_at: string;
};

export type NewRegistration = Omit<
  Registration,
  "id" | "status" | "proof_path" | "proof_uploaded_at" | "admin_note" | "verified_at" | "created_at" | "bib" | "race_status"
>;

export type HeroPhoto = { name: string; credit: string; uploaded_at: string };

export type SiteSettings = {
  hero: {
    photos: HeroPhoto[];
    /** 0.05–0.8 */
    opacity: number;
    /** detik per foto */
    interval: number;
  };
  /** Rekening pembayaran default semua event */
  payment?: PaymentInfo;
  /** Kontak, pengurus, tentang/visi/misi (kosong = isian contoh di content/site.ts) */
  profile?: Partial<OrgProfile>;
  /** true setelah data awal event dimasukkan ke database */
  eventsInitialized?: boolean;
};

export const defaultSettings: SiteSettings = {
  hero: { photos: [], opacity: 0.3, interval: 6 },
};

export interface Store {
  setBib(code: string, bib: string | null): Promise<void>;
  setRaceStatus(code: string, status: RaceStatus | null): Promise<void>;
  /** Simpan catatan waktu; yang client_id-nya sudah ada dilewati. Mengembalikan jumlah yang baru disimpan */
  addTiming(recs: NewTiming[]): Promise<number>;
  listTiming(eventSlug: string): Promise<TimingRecord[]>;
  deleteTiming(id: string): Promise<void>;
  /** null = belum pernah diinisialisasi (akan diisi data awal) */
  listEvents(): Promise<EventItem[] | null>;
  saveEvent(e: EventItem, sort?: number): Promise<void>;
  deleteEvent(slug: string): Promise<void>;
  getSettings(): Promise<SiteSettings>;
  saveSettings(s: SiteSettings): Promise<void>;
  /** Simpan file media publik (foto background), mengembalikan nama file */
  saveMedia(file: File): Promise<string>;
  readMedia(name: string): Promise<{ body: ArrayBuffer; contentType: string } | { redirect: string } | null>;
  deleteMedia(name: string): Promise<void>;

  readonly kind: "local" | "supabase";
  /** status bawaan "pending"; "waitlist" untuk pendaftar saat kuota penuh */
  create(r: NewRegistration & { status?: RegStatus }): Promise<Registration>;
  getByCode(code: string): Promise<Registration | null>;
  list(eventSlug?: string): Promise<Registration[]>;
  /** Jumlah pendaftar aktif (selain ditolak) per kategori */
  countActive(eventSlug: string): Promise<Record<string, number>>;
  existsActive(eventSlug: string, email: string, phone: string): Promise<boolean>;
  saveProof(code: string, file: File): Promise<void>;
  /** Mengembalikan isi file bukti (untuk admin) */
  readProof(path: string): Promise<{ body: ArrayBuffer; contentType: string } | null>;
  setStatus(code: string, status: RegStatus, note?: string): Promise<void>;
  /** Waiting list → dapat slot: status jadi "pending", batas bayar dihitung dari sekarang */
  offerSlot(code: string): Promise<void>;
  /** Ubah data identitas peserta (oleh admin) */
  updateRegistration(code: string, patch: Partial<Registration>): Promise<void>;
  /** Hapus pendaftaran beserta file bukti transfernya (permanen) */
  deleteRegistration(code: string): Promise<void>;

  /** Database atlet */
  listAthletes(): Promise<Athlete[]>;
  getAthlete(slug: string): Promise<Athlete | null>;
  saveAthlete(a: Athlete): Promise<void>;
  deleteAthlete(slug: string): Promise<void>;

  /** Catatan keuangan (uang kas) */
  listFinance(): Promise<Transaction[]>;
  getFinance(id: string): Promise<Transaction | null>;
  saveFinance(t: Transaction): Promise<void>;
  deleteFinance(id: string): Promise<void>;
  /** Simpan nota/bukti transaksi (privat), mengembalikan path untuk readProof */
  saveReceipt(file: File): Promise<string>;
  deleteReceipt(path: string): Promise<void>;
}
