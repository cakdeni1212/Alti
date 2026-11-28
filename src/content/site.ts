/**
 * KONTEN WEBSITE ALTI KAB. PROBOLINGGO
 * ------------------------------------
 * Teks profil, pengurus, kontak, dan rekening ada di file ini.
 * EVENT dikelola lewat Admin → Event (tersimpan di database).
 * Data bertanda  // CONTOH  masih isian sementara — ganti dengan data asli.
 */

export const site = {
  name: "ALTI Kabupaten Probolinggo",
  shortName: "ALTI Probolinggo",
  longName: "Asosiasi Lari Trail Indonesia — Pengurus Cabang Kabupaten Probolinggo",
  tagline: "Berlari, menjelajah, dan menjaga alam Probolinggo.",
  // CONTOH
  about:
    "ALTI Kabupaten Probolinggo adalah wadah para pelari trail di Probolinggo dan sekitarnya. Kami rutin mengadakan latihan bersama, edukasi keselamatan lari gunung, dan event trail run yang mengenalkan keindahan Bromo Tengger Semeru — terbuka untuk pemula sampai pelari berpengalaman.",
  // CONTOH
  vision:
    "Menjadi komunitas trail running yang aman, inklusif, dan berkontribusi pada pelestarian alam serta pariwisata Kabupaten Probolinggo.",
  // CONTOH
  missions: [
    "Mengadakan latihan bersama rutin yang ramah pemula.",
    "Mengedukasi keselamatan lari gunung dan prinsip Leave No Trace.",
    "Menyelenggarakan event trail run berkualitas di Probolinggo.",
    "Membina atlet trail lokal untuk berprestasi di tingkat regional dan nasional.",
  ],
  contact: {
    // CONTOH — ganti nomor WA panitia (format 62xxxx, tanpa + atau 0 di depan)
    whatsapp: "6281234567890",
    whatsappLabel: "0812-3456-7890",
    instagram: "alti_kabupatenprobolinggo",
    // CONTOH
    strava: "https://www.strava.com/clubs/",
    // CONTOH
    email: "altiprobolinggo@gmail.com",
    // CONTOH
    address: "Sekretariat ALTI Kab. Probolinggo, Kraksaan, Kabupaten Probolinggo, Jawa Timur",
  },
};

// CONTOH — ganti dengan susunan pengurus asli
export const pengurus = [
  { name: "Nama Ketua", role: "Ketua" },
  { name: "Nama Wakil", role: "Wakil Ketua" },
  { name: "Nama Sekretaris", role: "Sekretaris" },
  { name: "Nama Bendahara", role: "Bendahara" },
  { name: "Nama Koordinator", role: "Koord. Event & Latber" },
  { name: "Nama Koordinator", role: "Koord. Humas & Media" },
];

export type Category = {
  id: string;
  name: string;
  distanceKm: number;
  elevationM: number;
  cutoffHours: number;
  /** Kosongkan jika tidak ada batas usia */
  minAge?: number;
  maxAge?: number;
  price: number; // rupiah
  quota: number;
  description: string;
  facilities: string[];
};

/** Kolom standar formulir pendaftaran yang boleh disembunyikan per event */
export const optionalFields = {
  bib_name: "Nama di BIB",
  community: "Komunitas lari",
  jersey_size: "Ukuran jersey",
  blood_type: "Golongan darah",
  medical_notes: "Riwayat penyakit / alergi",
  emergency: "Kontak darurat",
} as const;
export type OptionalField = keyof typeof optionalFields;

export type ExtraField = {
  id: string;
  label: string;
  type: "text" | "url" | "textarea" | "select";
  required: boolean;
  help?: string;
  placeholder?: string;
  options?: string[]; // untuk type "select"
};

export type RegForm = {
  /** Kolom standar yang TIDAK ditampilkan */
  hidden?: OptionalField[];
  /** Pertanyaan tambahan khusus event ini */
  extra?: ExtraField[];
};

export function showField(e: Pick<EventItem, "form">, f: OptionalField) {
  return !e.form?.hidden?.includes(f);
}

export type BibTheme = "kaldera" | "malam" | "terang" | "custom";
export type BibDesign = {
  theme: BibTheme;
  /** Gambar background (untuk tema "custom") — rasio 20:14 disarankan */
  bg?: string;
  /** Warna teks di atas background custom */
  text?: "light" | "dark";
  /** Teks kecil di bawah, mis. sponsor / tagline */
  footer?: string;
};

export type SponsorTier = "utama" | "sponsor" | "partner";
export const sponsorTiers: Record<SponsorTier, string> = {
  utama: "Sponsor utama",
  sponsor: "Sponsor",
  partner: "Partner & media partner",
};
export type Sponsor = {
  name: string;
  /** URL logo (PNG transparan paling bagus) */
  logo?: string;
  /** Link website / Instagram sponsor (opsional) */
  url?: string;
  tier: SponsorTier;
  /** Logo ikut dicetak di BIB */
  onBib: boolean;
};

export type EventItem = {
  slug: string;
  title: string;
  subtitle: string;
  /** ISO date (YYYY-MM-DD). Kosongkan jika tanggal belum fix. */
  date: string | null;
  /** Teks tampilan jika tanggal belum fix, mis. "Desember 2026" */
  dateLabel: string;
  location: string;
  meetingPoint: string;
  gatherTime: string;
  description: string;
  registration: {
    open: boolean;
    closesAt: string | null; // ISO date
  };
  categories: Category[];
  rundown: { time: string; activity: string }[];
  rules: string[];
  faq: { q: string; a: string }[];
  /** Huruf depan nomor BIB, mis. "B" → B001 */
  bibPrefix?: string;
  /** Desain kartu BIB (cetak & halaman peserta) */
  bibDesign?: BibDesign;
  /** Sponsor & partner event (tampil di halaman event & BIB) */
  sponsors?: Sponsor[];
  /** Pengaturan timing: PIN panitia scan & daftar checkpoint */
  timing?: {
    pin?: string;
    checkpoints: { id: string; name: string; km?: string }[];
  };
  /** Halaman hasil lomba */
  results?: { show: boolean; official: boolean };
  /** Pengaturan formulir pendaftaran (kosong = semua kolom standar tampil) */
  form?: RegForm;
  /** Event tampil di website publik (false = draft/disembunyikan) */
  published?: boolean;
  poster?: string; // URL gambar poster (opsional)
  /** Informasi rute (opsional) */
  route?: {
    name: string;
    image: string; // path di /public
    distance: string;
    elevation: string;
    checkpoints: { name: string; km: string; note?: string }[];
  };
};

export const payment = {
  // CONTOH — ganti dengan rekening resmi panitia
  bankName: "BRI",
  accountNumber: "0000-01-000000-50-0",
  accountName: "ALTI Kab. Probolinggo",
  /** Path gambar QRIS di /public, kosongkan jika tidak ada */
  qrisImage: "",
  note: "Transfer sesuai nominal TEPAT termasuk 3 digit kode unik agar pembayaran mudah dicocokkan panitia.",
};

/**
 * Data awal event — hanya dipakai SEKALI untuk mengisi database saat pertama jalan.
 * Setelah itu, tambah/ubah event lewat Admin → Event.
 */
export const seedEvents: EventItem[] = [
  {
    slug: "kaldera-bromo-2026",
    title: "Playon Mubeng Kaldera Bromo 2026",
    subtitle: "Latihan bersama Kaldera Bromo — Chapter II",
    date: "2026-12-13",
    dateLabel: "13 Desember 2026",
    location: "Taman Nasional Bromo Tengger Semeru",
    meetingPoint: "Lava View, Cemoro Lawang (start & finish)",
    gatherTime: "05.00 WIB",
    description:
      "Berlari mengelilingi punggungan kaldera Bromo sejauh 35 km dengan total elevasi 2.912 m+. Jalur melintasi bibir kaldera, hutan, dan sabana dengan panorama lautan pasir, Gunung Bromo, dan Batok di sepanjang perjalanan. Latihan bersama ini ditujukan untuk pelari trail yang sudah terbiasa jarak jauh dan tanjakan.",
    registration: {
      open: true,
      closesAt: "2026-12-10", // CONTOH
    },
    categories: [
      {
        id: "lingkar-35k",
        name: "Lingkar Kaldera 35K",
        distanceKm: 35,
        elevationM: 2912,
        cutoffHours: 12, // start 05.30 – finish 17.30
        price: 175000,
        quota: 75,
        description:
          "Satu putaran penuh lingkar kaldera Bromo — 35,69 km / 2.912 m+. Wajib sudah berpengalaman lari trail jarak jauh dan siap menghadapi tanjakan panjang serta cuaca dingin.",
        facilities: [
          "Tiket masuk TN Bromo Tengger Semeru",
          "Asuransi dari TNBTS",
          "Water station & snack di Jemplang",
          "Makan besar di finish",
          "Sweeper",
          "Dokumentasi",
        ],
      },
    ],
    bibPrefix: "B",
    timing: { checkpoints: [{ id: "jemplang", name: "Jemplang", km: "15,50" }] },
    results: { show: false, official: false },
    form: {
      hidden: ["jersey_size"],
      extra: [
        {
          id: "link_kualifikasi",
          label: "Link kualifikasi",
          type: "url",
          required: true,
          placeholder: "https://www.strava.com/athletes/…",
          help: "Kirim link akun Strava atau link hasil race trail yang pernah kamu ikuti.",
        },
      ],
    },
    route: {
      name: "Lingkar Kaldera Bromo",
      image: "/rute-kaldera-2026.jpg",
      distance: "35,69 km",
      elevation: "2.912 m+",
      checkpoints: [
        { name: "Start — Lava View", km: "0", note: "Start 05.30 WIB" },
        { name: "Jemplang", km: "15,50", note: "Checkpoint — water station & snack" },
        { name: "Finish — Lava View", km: "35,69", note: "Batas finish 17.30 WIB" },
      ],
    },
    rundown: [
      { time: "05.00", activity: "Briefing keselamatan & pemanasan di Lava View" },
      { time: "05.30", activity: "Start bersama" },
      { time: "17.30", activity: "Batas finish di Lava View, foto bersama & makan" },
    ],
    rules: [
      "Peserta wajib dalam kondisi sehat, sudah berpengalaman lari trail jarak jauh, dan bertanggung jawab atas kesehatannya sendiri.",
      "Perlengkapan wajib: hydration pack/botol minimal 1 liter, jaket/windbreaker, headlamp, peluit, makanan/energy gel, dan ponsel aktif.",
      "Peserta yang tidak sanggup melanjutkan atau melewati batas waktu wajib berhenti dan mengikuti arahan panitia/sweeper.",
      "Dilarang membuang sampah di jalur — terapkan Leave No Trace.",
      "Ikuti arahan panitia dan tanda jalur. Dilarang memotong jalur.",
      "Biaya pendaftaran yang sudah dibayar tidak dapat dikembalikan.",
    ],
    faq: [
      {
        q: "Pemula boleh ikut?",
        a: "Latber ini hanya satu kategori 35 km dengan elevasi 2.912 m+, jadi disarankan untuk pelari yang sudah pernah lari trail jarak jauh (minimal 21 km di jalur trail). Boleh sambil power hiking di tanjakan, asalkan sanggup mengejar cut-off.",
      },
      {
        q: "Tanggal pastinya kapan?",
        a: "Minggu, 13 Desember 2026. Briefing pukul 05.00 WIB dan start pukul 05.30 WIB di Lava View, Cemoro Lawang.",
      },
      {
        q: "Bagaimana cara konfirmasi pembayaran?",
        a: "Setelah daftar kamu dapat kode registrasi. Transfer sesuai nominal (termasuk kode unik), lalu upload bukti transfer di halaman Cek Pendaftaran. Panitia akan memverifikasi maksimal 2×24 jam.",
      },
      {
        q: "Datang dari luar kota, aksesnya bagaimana?",
        a: "Dari Probolinggo kota sekitar 1,5 jam ke Cemoro Lawang via Sukapura. Disarankan menginap di homestay sekitar Cemoro Lawang malam sebelumnya.",
      },
      {
        q: "Ada checkpoint di tengah rute?",
        a: "Ada. Checkpoint di Jemplang (KM 15,50) dengan water station dan snack. Sweeper menyisir di belakang peserta terakhir, dan peserta yang tidak sanggup melanjutkan akan dibantu evakuasi oleh panitia.",
      },
      {
        q: "Apakah perlu tiket masuk TNBTS?",
        a: "Tidak perlu beli sendiri. Biaya pendaftaran Rp 175.000 sudah termasuk tiket masuk Taman Nasional Bromo Tengger Semeru dan asuransi dari TNBTS.",
      },
    ],
  },
  {
    // CONTOH — event lampau, ganti dengan data Chapter I yang asli
    slug: "kaldera-bromo-2025",
    title: "Kaldera Bromo Chapter I",
    subtitle: "Latihan bersama perdana mengelilingi kaldera",
    date: "2025-12-14",
    dateLabel: "14 Desember 2025",
    location: "Taman Nasional Bromo Tengger Semeru",
    meetingPoint: "Cemoro Lawang",
    gatherTime: "04.30 WIB",
    description: "Latber perdana ALTI Kab. Probolinggo di kaldera Bromo.",
    registration: { open: false, closesAt: null },
    categories: [
      {
        id: "latber-10k",
        name: "Latber 10K",
        distanceKm: 10,
        elevationM: 400,
        cutoffHours: 4,
        minAge: 15,
        maxAge: 70,
        price: 0,
        quota: 0,
        description: "",
        facilities: [],
      },
    ],
    rundown: [],
    rules: [],
    faq: [],
  },
];

export const jerseySizes = ["XS", "S", "M", "L", "XL", "XXL", "3XL"];
export const bloodTypes = ["A", "B", "AB", "O", "Tidak tahu"];

// Taruh foto di folder public/galeri lalu daftarkan di sini.
export const gallery: { src: string; caption: string }[] = [];

export function getCategory(event: EventItem, id: string) {
  return event.categories.find((c) => c.id === id);
}

export type EventStatus = "open" | "upcoming" | "closed" | "past";

export function eventStatus(e: EventItem, now = new Date()): EventStatus {
  const today = now.toISOString().slice(0, 10);
  if (e.date && e.date < today) return "past";
  if (e.registration.open) {
    if (e.registration.closesAt && e.registration.closesAt < today) return "closed";
    return "open";
  }
  return "upcoming";
}

/**
 * Foto background banner beranda bawaan — dipakai selama belum ada foto
 * yang diupload lewat Admin → Pengaturan.
 * Sumber: Wikimedia Commons, "Gunung Bromo sunrise - Indonesia.jpg", CC BY-SA 4.0.
 */
export const defaultHeroPhoto = {
  src: "/bromo.jpg",
  credit: "Foto: Thomas Fuhrmann / Wikimedia Commons (CC BY-SA 4.0)",
  creditUrl: "https://commons.wikimedia.org/wiki/File:Gunung_Bromo_sunrise_-_Indonesia.jpg",
};
