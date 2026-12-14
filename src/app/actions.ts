"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { randomInt, randomUUID } from "crypto";
import { eventStatus, getCategory, jerseySizes, bloodTypes, showField, citizenKeys, priceFor, raceDayReached, todayWib, type Citizenship } from "@/content/site";
import { getAllEvents, getEventBySlug } from "@/lib/events";
import { cleanEvent, slugify } from "@/lib/event-input";
import { cleanProfile } from "@/lib/profile";
import { cleanPayment } from "@/lib/payment";
import { cleanAthleteInput, uniqueSlug } from "@/lib/athletes";
import { cleanTxInput } from "@/lib/finance-server";
import { isActiveEntry, isExpired, quotaFrom } from "@/lib/quota";
import { assignAllBibs, assignBib } from "@/lib/bib";
import { timingLogin } from "@/lib/timing-auth";
import { db, EDIT_LOG_KEY, type EditLogEntry, type NewTiming, type RegStatus, type Registration, type TimingPoint } from "@/lib/db";
import { ageOn, normalizePhone } from "@/lib/format";
import { checkPassword, endSession, requireAdmin, startSession } from "@/lib/auth";

export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
  ok?: boolean;
};

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function makeCode() {
  let s = "";
  for (let i = 0; i < 6; i++) s += CODE_CHARS[randomInt(CODE_CHARS.length)];
  return `KB-${s}`;
}

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/* ---------------- PENDAFTARAN ---------------- */

export async function registerAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const values: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string" && !k.startsWith("$")) values[k] = v;

  const event = await getEventBySlug(str(fd, "event"));
  if (!event || eventStatus(event) !== "open") return { error: "Pendaftaran event ini sudah ditutup.", values };
  const cat = getCategory(event, str(fd, "category"));
  if (!cat) return { error: "Kategori tidak valid.", values };

  const f = {
    full_name: str(fd, "full_name"),
    bib_name: str(fd, "bib_name").toUpperCase(),
    gender: str(fd, "gender"),
    birth_date: str(fd, "birth_date"),
    email: str(fd, "email").toLowerCase(),
    phone: normalizePhone(str(fd, "phone")),
    city: str(fd, "city"),
    community: str(fd, "community"),
    jersey_size: str(fd, "jersey_size"),
    blood_type: str(fd, "blood_type"),
    medical_notes: str(fd, "medical_notes"),
    emergency_name: str(fd, "emergency_name"),
    emergency_phone: normalizePhone(str(fd, "emergency_phone")),
    emergency_relation: str(fd, "emergency_relation"),
  };

  const errs: Record<string, string> = {};
  const show = (k: Parameters<typeof showField>[1]) => showField(event, k);
  // Kewarganegaraan & identitas (untuk SIMAKSI taman nasional)
  const wn: Citizenship = event.wna && str(fd, "wn") === "WNA" ? "WNA" : "WNI";
  const country = wn === "WNA" ? str(fd, "country").slice(0, 60) : "";
  // WNA boleh nomor luar negeri: tulis dengan kode negara (+60…). Nomor diawali 0 dianggap nomor Indonesia.
  const intlPhone = (raw: string) => (raw.trim().startsWith("+") ? raw.replace(/\D/g, "") : normalizePhone(raw));
  if (wn === "WNA") {
    f.phone = intlPhone(str(fd, "phone"));
    f.emergency_phone = intlPhone(str(fd, "emergency_phone"));
  }
  const phoneOk = (p: string) => (wn === "WNA" ? /^[1-9]\d{7,14}$/.test(p) : /^62\d{8,13}$/.test(p));
  let idNumber = show("identity") ? str(fd, "id_number").toUpperCase().replace(/\s+/g, "").slice(0, 30) : "";
  if (f.full_name.length < 3) errs.full_name = wn === "WNA" ? "Isi nama lengkap sesuai paspor." : "Isi nama lengkap sesuai KTP.";
  if (event.wna && !["WNI", "WNA"].includes(str(fd, "wn"))) errs.wn = "Pilih kewarganegaraan.";
  if (wn === "WNA" && country.length < 2) errs.country = "Isi negara asal.";
  if (show("identity")) {
    if (wn === "WNI") {
      idNumber = idNumber.replace(/\D/g, "");
      if (!/^\d{16}$/.test(idNumber)) errs.id_number = "NIK harus 16 angka (lihat KTP).";
    } else if (!/^[A-Z0-9]{5,20}$/.test(idNumber)) errs.id_number = "Nomor paspor tidak valid.";
  }
  if (!show("bib_name")) f.bib_name = "";
  if (!show("community")) f.community = "";
  if (!show("jersey_size")) f.jersey_size = "";
  if (!show("blood_type")) f.blood_type = "";
  if (!show("medical_notes")) f.medical_notes = "";
  if (!show("emergency")) {
    f.emergency_name = "";
    f.emergency_phone = "";
    f.emergency_relation = "";
  }
  if (show("bib_name") && (!f.bib_name || f.bib_name.length > 12)) errs.bib_name = "Nama di BIB 1–12 karakter.";
  if (f.gender !== "L" && f.gender !== "P") errs.gender = "Pilih jenis kelamin.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.birth_date)) errs.birth_date = "Isi tanggal lahir.";
  else {
    const refDate = event.date ? new Date(event.date + "T00:00:00") : new Date();
    const age = ageOn(f.birth_date, refDate);
    if (age < 0 || age > 100) errs.birth_date = "Tanggal lahir tidak valid.";
    else if (cat.minAge !== undefined && age < cat.minAge)
      errs.birth_date = `Usia minimal peserta ${cat.name} adalah ${cat.minAge} tahun (usiamu ${age}).`;
    else if (cat.maxAge !== undefined && age > cat.maxAge)
      errs.birth_date = `Usia maksimal peserta ${cat.name} adalah ${cat.maxAge} tahun (usiamu ${age}).`;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) errs.email = "Email tidak valid.";
  if (!phoneOk(f.phone)) errs.phone = wn === "WNA" ? "Invalid WhatsApp number — include country code, e.g. +60 12 345 6789." : "Nomor WhatsApp tidak valid.";
  if (!f.city) errs.city = "Isi kota asal.";
  if (show("jersey_size") && !jerseySizes.includes(f.jersey_size)) errs.jersey_size = "Pilih ukuran jersey.";
  if (show("blood_type") && !bloodTypes.includes(f.blood_type)) errs.blood_type = "Pilih golongan darah.";
  if (show("emergency")) {
    if (!f.emergency_name) errs.emergency_name = "Isi nama kontak darurat.";
    if (!phoneOk(f.emergency_phone)) errs.emergency_phone = "Nomor kontak darurat tidak valid.";
    else if (f.emergency_phone === f.phone) errs.emergency_phone = "Kontak darurat harus nomor orang lain.";
    if (!f.emergency_relation) errs.emergency_relation = "Isi hubungan (mis. istri, ayah, teman).";
  }

  // Pertanyaan tambahan khusus event
  const answers: Record<string, string> = {};
  if (event.wna) answers[citizenKeys.wn] = wn;
  if (country) answers[citizenKeys.country] = country;
  if (idNumber) answers[citizenKeys.id] = idNumber;
  for (const x of event.form?.extra ?? []) {
    const key = `x_${x.id}`;
    let val = str(fd, key).slice(0, x.type === "textarea" ? 2000 : 500);
    if (!val) {
      if (x.required) errs[key] = `${x.label} wajib diisi.`;
      continue;
    }
    if (x.type === "url") {
      if (!/^https?:\/\//i.test(val)) val = "https://" + val;
      try {
        const u = new URL(val);
        if (!u.hostname.includes(".")) throw new Error();
        val = u.toString();
      } catch {
        errs[key] = `${x.label}: link tidak valid. Contoh: https://www.strava.com/athletes/12345`;
        continue;
      }
    }
    if (x.type === "select" && !(x.options ?? []).includes(val)) {
      errs[key] = `Pilih ${x.label.toLowerCase()}.`;
      continue;
    }
    answers[x.id] = val;
  }
  if (fd.get("agree") !== "on") errs.agree = "Kamu harus menyetujui ketentuan peserta.";

  if (Object.keys(errs).length) return { fieldErrors: errs, error: "Periksa kembali isian yang ditandai.", values };

  const regs = await db.list(event.slug);
  // pendaftaran lama yang kedaluwarsa (tidak bayar) / ditolak tidak menghalangi daftar ulang
  if (regs.some((r) => isActiveEntry(r, event) && (r.email.toLowerCase() === f.email || r.phone === f.phone))) {
    return {
      error: "Email atau nomor WhatsApp ini sudah terdaftar di event ini. Cek status pendaftaranmu di menu Cek Pendaftaran.",
      values,
    };
  }

  // Kuota penuh → masuk waiting list (jika dibuka), tanpa bayar dulu
  const quota = quotaFrom(event, regs);
  const toWaitlist = quota.left[cat.id] <= 0;
  if (toWaitlist && !quota.canWait[cat.id])
    return { error: `Maaf, kuota ${cat.name}${quota.waiting[cat.id] ? " dan waiting list" : ""} sudah penuh.`, values };

  const price = priceFor(cat, wn);
  const unique = price > 0 ? randomInt(101, 999) : 0;
  let code = "";
  for (let i = 0; i < 5; i++) {
    code = makeCode();
    if (!(await db.getByCode(code))) break;
  }

  await db.create({
    ...f,
    gender: f.gender as "L" | "P",
    answers,
    code,
    event_slug: event.slug,
    category_id: cat.id,
    price,
    unique_code: unique,
    amount: price + unique,
    ...(toWaitlist ? { status: "waitlist" as const } : {}),
  });

  revalidatePath("/");
  revalidatePath("/event");
  revalidatePath(`/event/${event.slug}`);
  redirect(`/cek/${code}?baru=1`);
}

/* ---------------- CEK PENDAFTARAN ---------------- */

export async function lookupAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const code = str(fd, "code").toUpperCase().replace(/\s/g, "");
  const phone = normalizePhone(str(fd, "phone"));
  const values = { code: str(fd, "code"), phone: str(fd, "phone") };
  const full = code.startsWith("KB-") ? code : `KB-${code}`;
  const reg = await db.getByCode(full);
  if (!reg || reg.phone !== phone) {
    return { error: "Data tidak ditemukan. Pastikan kode registrasi dan nomor WhatsApp sesuai saat mendaftar.", values };
  }
  redirect(`/cek/${reg.code}`);
}

/* ---------------- UPLOAD BUKTI ---------------- */

const ALLOWED = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

export async function uploadProofAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const code = str(fd, "code");
  const file = fd.get("proof");
  const reg = await db.getByCode(code);
  if (!reg) return { error: "Pendaftaran tidak ditemukan." };
  if (reg.status === "paid") return { error: "Pembayaran sudah terverifikasi." };
  if (reg.status === "waitlist") return { error: "Kamu masih di waiting list — belum perlu membayar." };
  if (!(file instanceof File) || file.size === 0) return { error: "Pilih file bukti transfer dulu." };
  if (!ALLOWED.includes(file.type)) return { error: "Format harus JPG, PNG, WEBP, atau PDF." };
  if (file.size > 5 * 1024 * 1024) return { error: "Ukuran file maksimal 5 MB." };

  // Lewat batas bayar: boleh upload hanya jika slot kategorinya masih ada
  const event = await getEventBySlug(reg.event_slug, true);
  if (event && isExpired(reg, event)) {
    const left = quotaFrom(event, await db.list(event.slug)).left[reg.category_id] ?? 0;
    if (left <= 0)
      return { error: "Batas waktu pembayaran sudah lewat dan slot kategori ini sudah habis. Silakan hubungi panitia." };
  }

  await db.saveProof(code, file);
  revalidatePath(`/cek/${code}`);
  revalidatePath("/admin");
  return { ok: true };
}

/* ---------------- ADMIN ---------------- */

export async function loginAction(_prev: FormState, fd: FormData): Promise<FormState> {
  if (!process.env.ADMIN_PASSWORD) return { error: "ADMIN_PASSWORD belum diset di file .env.local." };
  if (!checkPassword(str(fd, "password"))) return { error: "Password salah." };
  await startSession();
  redirect("/admin");
}

export async function logoutAction() {
  await endSession();
  redirect("/admin/login");
}

export async function setStatusAction(fd: FormData) {
  await requireAdmin();
  const code = str(fd, "code");
  const status = str(fd, "status") as RegStatus;
  if (!["pending", "uploaded", "paid", "rejected"].includes(status)) throw new Error("Status tidak valid");
  let note = str(fd, "note");
  if (status === "rejected" && !note) note = "Bukti transfer tidak sesuai / nominal tidak cocok.";
  await db.setStatus(code, status, note);
  if (status === "paid") {
    const reg = await db.getByCode(code);
    const event = reg && (await getEventBySlug(reg.event_slug, true));
    if (event) await assignBib(event, code);
  }
  revalidatePath("/admin");
  revalidatePath(`/admin/${code}`);
  revalidatePath(`/cek/${code}`);
}

export async function offerSlotAction(fd: FormData) {
  await requireAdmin();
  const code = str(fd, "code");
  const reg = await db.getByCode(code);
  if (!reg || reg.status !== "waitlist") redirect(`/admin/${code}`);
  const event = await getEventBySlug(reg.event_slug, true);
  if (!event) redirect(`/admin/${code}`);
  const free = quotaFrom(event, await db.list(event.slug)).free[reg.category_id] ?? 0;
  if (free <= 0) redirect(`/admin/${code}?penuh=1`);
  await db.offerSlot(code);
  revalidatePath("/admin");
  revalidatePath(`/cek/${code}`);
  revalidatePath(`/event/${event.slug}`);
  redirect(`/admin/${code}?ditawarkan=1`);
}

export async function deleteRegistrationAction(_prev: { error?: string }, fd: FormData): Promise<{ error?: string }> {
  await requireAdmin();
  const code = str(fd, "code");
  if (str(fd, "confirm") !== "HAPUS") return { error: 'Ketik HAPUS untuk konfirmasi.' };
  const reg = await db.getByCode(code);
  if (!reg) return { error: "Peserta tidak ditemukan (mungkin sudah dihapus)." };
  try {
    // catatan waktu (scan start/checkpoint/finish) milik BIB ini ikut dihapus
    if (reg.bib) {
      const recs = (await db.listTiming(reg.event_slug)).filter((t) => t.bib === reg.bib && t.source !== "gun");
      for (const t of recs) await db.deleteTiming(t.id);
    }
    await db.deleteRegistration(code);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Gagal menghapus peserta." };
  }
  revalidatePath("/admin");
  revalidatePath(`/cek/${code}`);
  revalidatePath(`/event/${reg.event_slug}`);
  revalidatePath(`/event/${reg.event_slug}/hasil`);
  redirect(`/admin?event=${reg.event_slug}&dihapus=${encodeURIComponent(reg.full_name.slice(0, 60))}`);
}

/* ---------------- PENGATURAN (foto background) ---------------- */

const IMG_TYPES = ["image/jpeg", "image/png", "image/webp"];

export async function uploadHeroPhotoAction(fd: FormData): Promise<{ error?: string }> {
  await requireAdmin();
  const file = fd.get("photo");
  if (!(file instanceof File) || file.size === 0) return { error: "File kosong." };
  if (!IMG_TYPES.includes(file.type)) return { error: `${file.name}: format harus JPG, PNG, atau WEBP.` };
  if (file.size > 5 * 1024 * 1024) return { error: `${file.name}: ukuran maksimal 5 MB.` };
  const name = await db.saveMedia(file);
  const s = await db.getSettings();
  s.hero.photos.push({ name, credit: str(fd, "credit").slice(0, 120), uploaded_at: new Date().toISOString() });
  await db.saveSettings(s);
  revalidatePath("/");
  revalidatePath("/admin/pengaturan");
  return {};
}

export async function deleteHeroPhotoAction(fd: FormData) {
  await requireAdmin();
  const name = str(fd, "name");
  const s = await db.getSettings();
  s.hero.photos = s.hero.photos.filter((p) => p.name !== name);
  await db.saveSettings(s);
  await db.deleteMedia(name);
  revalidatePath("/");
  revalidatePath("/admin/pengaturan");
}

export async function moveHeroPhotoAction(fd: FormData) {
  await requireAdmin();
  const name = str(fd, "name");
  const dir = str(fd, "dir") === "up" ? -1 : 1;
  const s = await db.getSettings();
  const i = s.hero.photos.findIndex((p) => p.name === name);
  const j = i + dir;
  if (i >= 0 && j >= 0 && j < s.hero.photos.length) {
    [s.hero.photos[i], s.hero.photos[j]] = [s.hero.photos[j], s.hero.photos[i]];
    await db.saveSettings(s);
  }
  revalidatePath("/");
  revalidatePath("/admin/pengaturan");
}

export async function saveHeroSettingsAction(fd: FormData) {
  await requireAdmin();
  const s = await db.getSettings();
  const op = Number(fd.get("opacity"));
  const iv = Number(fd.get("interval"));
  if (Number.isFinite(op)) s.hero.opacity = Math.min(0.8, Math.max(0.05, op / 100));
  if (Number.isFinite(iv)) s.hero.interval = Math.min(30, Math.max(3, Math.round(iv)));
  await db.saveSettings(s);
  revalidatePath("/");
  revalidatePath("/admin/pengaturan");
}

export async function savePaymentSettingsAction(_prev: EventFormState, fd: FormData): Promise<EventFormState> {
  await requireAdmin();
  let raw: unknown;
  try {
    raw = JSON.parse(String(fd.get("data") ?? "{}"));
  } catch {
    return { error: "Data form rusak, coba muat ulang halaman." };
  }
  const cleaned = cleanPayment(raw);
  let payment = cleaned.payment;
  if (cleaned.errors.length) return { error: "Periksa kembali data rekening.", errors: cleaned.errors };
  try {
    const qris = await uploadImage(fd, "qrisFile");
    if (qris) payment = { accounts: [], note: "", ...payment, qris };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Gagal upload QRIS." };
  }
  if (!payment) return { error: "Isi minimal 1 rekening atau QRIS." };
  const s = await db.getSettings();
  s.payment = payment;
  await db.saveSettings(s);
  revalidatePath("/admin/pengaturan");
  revalidatePath("/cek", "layout");
  redirect("/admin/pengaturan?rekening=1#rekening");
}

export async function saveProfileSettingsAction(_prev: EventFormState, fd: FormData): Promise<EventFormState> {
  await requireAdmin();
  let raw: { pengurus?: { photo?: string }[] } & Record<string, unknown>;
  try {
    raw = JSON.parse(String(fd.get("data") ?? "{}"));
  } catch {
    return { error: "Data form rusak, coba muat ulang halaman." };
  }
  try {
    for (const [i, p] of (Array.isArray(raw.pengurus) ? raw.pengurus : []).entries()) {
      const photo = await uploadImage(fd, `pengurusFile${i}`);
      if (photo && p) p.photo = photo;
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Gagal upload foto pengurus." };
  }
  const { profile, errors } = cleanProfile(raw);
  if (errors.length) return { error: "Periksa kembali isian kontak & pengurus.", errors };
  const s = await db.getSettings();
  s.profile = profile;
  await db.saveSettings(s);
  revalidatePath("/", "layout");
  redirect("/admin/pengaturan?kontak=1#kontak");
}

/* ---------------- EVENT (admin) ---------------- */

export type EventFormState = { error?: string; errors?: string[]; savedSlug?: string };

function revalidateEvent(slug: string) {
  revalidatePath("/");
  revalidatePath("/event");
  revalidatePath(`/event/${slug}`);
  revalidatePath("/admin");
  revalidatePath("/admin/event");
}

async function uploadImage(fd: FormData, key: string): Promise<string | undefined> {
  const f = fd.get(key);
  if (!(f instanceof File) || f.size === 0) return undefined;
  if (!IMG_TYPES.includes(f.type)) throw new Error("Gambar harus JPG, PNG, atau WEBP.");
  if (f.size > 5 * 1024 * 1024) throw new Error("Ukuran gambar maksimal 5 MB.");
  return `/api/media/${await db.saveMedia(f)}`;
}

export async function saveEventAction(_prev: EventFormState, fd: FormData): Promise<EventFormState> {
  await requireAdmin();
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(String(fd.get("data") ?? "{}"));
  } catch {
    return { error: "Data form rusak, coba muat ulang halaman." };
  }

  const all = await getAllEvents();
  const originalSlug = str(fd, "originalSlug");
  const existing = originalSlug ? all.find((e) => e.slug === originalSlug) : undefined;
  if (originalSlug && !existing) return { error: "Event yang diedit tidak ditemukan." };

  // Slug: tetap untuk event lama, dibuat dari judul untuk event baru
  if (existing) raw.slug = existing.slug;
  else {
    let slug = slugify(String(raw.slug || raw.title || ""));
    if (!slug) return { error: "Judul event wajib diisi." };
    const base = slug;
    for (let i = 2; all.some((e) => e.slug === slug); i++) slug = `${base}-${i}`;
    raw.slug = slug;
  }

  const { event, errors } = cleanEvent(raw);
  if (!event) return { error: "Periksa kembali isian event.", errors };
  // pengaturan halaman hasil dikelola di Admin → Hasil
  if (existing?.results) event.results = existing.results;
  // daftar panitia/sweeper juga dikelola di Admin → Hasil
  if (existing?.crew) event.crew = existing.crew;
  // BIB prefix tidak boleh diganti jika sudah ada BIB terbit
  if (existing && (existing.bibPrefix ?? "") !== (event.bibPrefix ?? "")) {
    const issued = (await db.list(existing.slug)).some((r) => r.bib);
    if (issued) return { error: "Huruf depan BIB tidak bisa diganti karena BIB peserta sudah terbit." };
  }

  // Kategori yang sudah punya pendaftar tidak boleh dihapus
  if (existing) {
    const counts = await db.countActive(existing.slug);
    const regs = await db.list(existing.slug);
    const removed = existing.categories.filter((c) => !event.categories.some((n) => n.id === c.id));
    const blocked = removed.filter((c) => (counts[c.id] ?? 0) > 0 || regs.some((r) => r.category_id === c.id));
    if (blocked.length)
      return { error: `Kategori "${blocked.map((c) => c.name).join(", ")}" sudah punya pendaftar dan tidak bisa dihapus.` };
  }

  try {
    const poster = await uploadImage(fd, "posterFile");
    if (poster) event.poster = poster;
    const routeImg = await uploadImage(fd, "routeFile");
    if (routeImg && event.route) event.route.image = routeImg;
    const bibBg = await uploadImage(fd, "bibFile");
    if (bibBg && event.bibDesign) event.bibDesign.bg = bibBg;
    const certBg = await uploadImage(fd, "certFile");
    if (certBg && event.certificate) event.certificate.bg = certBg;
    if (raw.payment) {
      const qris = await uploadImage(fd, "qrisFile");
      if (qris) event.payment = { accounts: [], note: "", ...event.payment, qris };
    }
    for (const [i, sp] of (event.sponsors ?? []).entries()) {
      const logo = await uploadImage(fd, `sponsorFile${i}`);
      if (logo) sp.logo = logo;
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Gagal upload gambar." };
  }

  await db.saveEvent(event);
  revalidateEvent(event.slug);
  redirect(`/admin/event/${event.slug}?${existing ? "tersimpan" : "baru"}=1`);
}

export async function deleteEventAction(_prev: EventFormState, fd: FormData): Promise<EventFormState> {
  await requireAdmin();
  const slug = str(fd, "slug");
  const regs = await db.list(slug);
  if (regs.length > 0)
    return {
      error: `Event ini sudah punya ${regs.length} pendaftar, jadi tidak bisa dihapus. Sembunyikan saja dari website (hilangkan centang "Tampilkan di website").`,
    };
  await db.deleteEvent(slug);
  revalidateEvent(slug);
  redirect("/admin/event");
}

export async function togglePublishAction(fd: FormData) {
  await requireAdmin();
  const slug = str(fd, "slug");
  const e = (await getAllEvents()).find((x) => x.slug === slug);
  if (!e) return;
  await db.saveEvent({ ...e, published: e.published === false });
  revalidateEvent(slug);
}

/* ---------------- TIMING ---------------- */

export async function timingLoginAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const event = await getEventBySlug(str(fd, "slug"), true);
  if (!event) return { error: "Event tidak ditemukan." };
  if (!event.timing?.pin) return { error: "PIN timing belum diatur admin untuk event ini." };
  if (!(await timingLogin(event, str(fd, "pin")))) return { error: "PIN salah." };
  redirect(`/timing/${event.slug}`);
}

/* ---------------- HASIL LOMBA (admin) ---------------- */

/** "HH:MM" / "HH:MM:SS" pada tanggal event (WIB) → epoch ms */
function wibToMs(date: string, time: string) {
  const t = time.trim();
  if (!/^\d{1,2}:\d{2}(:\d{2})?$/.test(t)) return NaN;
  const [h, m, s = "0"] = t.split(":");
  return Date.parse(`${date}T${h.padStart(2, "0")}:${m}:${s.padStart(2, "0")}+07:00`);
}

function eventDay(e: { date: string | null }) {
  return e.date ?? new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
}

function revalidateResults(slug: string) {
  revalidatePath(`/event/${slug}/hasil`);
  revalidatePath("/admin/hasil");
}

export async function assignBibsAction(fd: FormData) {
  await requireAdmin();
  const event = await getEventBySlug(str(fd, "slug"), true);
  if (!event) return;
  await assignAllBibs(event);
  revalidatePath("/admin");
  revalidateResults(event.slug);
}

export async function setResultsVisibilityAction(fd: FormData) {
  await requireAdmin();
  const event = await getEventBySlug(str(fd, "slug"), true);
  if (!event) return;
  const field = str(fd, "field");
  const key = field === "official" ? "official" : field === "auto" ? "auto" : "show";
  const value = str(fd, "value") === "1";
  // hasil resmi dikunci sampai hari H, supaya peserta tidak tercap DNS sebelum lomba
  if (key === "official" && value && !raceDayReached(event)) return;
  const cur = event.results ?? { show: false, official: false };
  const next = { ...cur, [key]: value, ...(key === "official" ? { officialOn: value ? todayWib() : undefined } : {}) };
  await db.saveEvent({ ...event, results: next });
  revalidateEvent(event.slug);
  revalidateResults(event.slug);
}

export async function setGunAction(fd: FormData) {
  await requireAdmin();
  const event = await getEventBySlug(str(fd, "slug"), true);
  if (!event) return;
  const ms = wibToMs(eventDay(event), str(fd, "time"));
  if (!Number.isFinite(ms)) return;
  const cat = str(fd, "category") || "*";
  await db.addTiming([
    { event_slug: event.slug, bib: cat, point: "gun", time_ms: ms, source: "gun", device: "admin", client_id: `admin-${randomUUID()}` },
  ]);
  revalidateResults(event.slug);
}

export async function saveRunnerResultAction(fd: FormData) {
  await requireAdmin();
  const event = await getEventBySlug(str(fd, "slug"), true);
  if (!event) return;
  const bib = str(fd, "bib");
  const code = str(fd, "code");
  const day = eventDay(event);
  const points = ["start", ...(event.timing?.checkpoints ?? []).map((c) => `cp:${c.id}`), "finish"];
  const existing = (await db.listTiming(event.slug)).filter((r) => r.bib === bib);

  const add: NewTiming[] = [];
  for (const p of points) {
    const raw = str(fd, `t_${p}`);
    const orig = str(fd, `o_${p}`);
    if (raw === orig) continue; // tidak diubah
    if (!raw) {
      // dikosongkan → hapus semua catatan titik ini
      for (const r of existing.filter((x) => x.point === p)) await db.deleteTiming(r.id);
      continue;
    }
    const ms = wibToMs(day, raw);
    if (Number.isFinite(ms))
      add.push({ event_slug: event.slug, bib, point: p as TimingPoint, time_ms: ms, source: "manual", device: "admin", client_id: `admin-${randomUUID()}` });
  }
  if (add.length) await db.addTiming(add);

  const rs = str(fd, "race_status");
  await db.setRaceStatus(code, rs === "DNF" || rs === "DNS" || rs === "DQ" ? rs : null);
  revalidateResults(event.slug);
}

export async function deleteTimingAction(fd: FormData) {
  await requireAdmin();
  await db.deleteTiming(str(fd, "id"));
  revalidateResults(str(fd, "slug"));
}

/* ---------------- DATABASE ATLET (admin) ---------------- */

export type AthleteFormState = { error?: string; errors?: string[] };

function revalidateAthletes(slug?: string) {
  revalidatePath("/");
  revalidatePath("/atlet");
  if (slug) revalidatePath(`/atlet/${slug}`);
  revalidatePath("/admin/atlet");
}

export async function saveAthleteAction(_prev: AthleteFormState, fd: FormData): Promise<AthleteFormState> {
  await requireAdmin();
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(String(fd.get("data") ?? "{}"));
  } catch {
    return { error: "Data form rusak, coba muat ulang halaman." };
  }
  const { errors, value } = cleanAthleteInput(raw);
  if (errors.length) return { error: "Periksa kembali data atlet.", errors };

  const original = typeof raw.originalSlug === "string" ? await db.getAthlete(raw.originalSlug) : null;
  let photo = value.photo;
  try {
    photo = (await uploadImage(fd, "photoFile")) ?? photo;
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Gagal upload foto." };
  }
  // data ITRA baru ditempel → catat tanggal update
  const itra = value.itra && raw.itraTouched === true ? { ...value.itra, updatedAt: new Date().toISOString() } : value.itra;
  const now = new Date().toISOString();
  const slug = original?.slug ?? (await uniqueSlug(value.name));
  await db.saveAthlete({
    ...value,
    photo,
    itra,
    slug,
    // disimpan admin → bukan lagi kiriman baru
    ...(original?.source ? { source: original.source } : {}),
    ...(original?.consentAt ? { consentAt: original.consentAt } : {}),
    createdAt: original?.createdAt ?? now,
    updatedAt: now,
  });
  revalidateAthletes(slug);
  redirect(`/admin/atlet/${slug}?tersimpan=1`);
}

export async function deleteAthleteAction(fd: FormData) {
  await requireAdmin();
  const slug = str(fd, "slug");
  if (str(fd, "confirm") !== "HAPUS") redirect(`/admin/atlet/${slug}?konfirmasi=1`);
  const a = await db.getAthlete(slug);
  if (a) await db.deleteAthlete(slug);
  revalidateAthletes(slug);
  redirect(`/admin/atlet?dihapus=${encodeURIComponent(a?.name ?? slug)}`);
}

/* ---------------- KEUANGAN / UANG KAS (admin) ---------------- */

export type TxFormState = { error?: string; errors?: string[] };

const RECEIPT_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

export async function saveTxAction(_prev: TxFormState, fd: FormData): Promise<TxFormState> {
  await requireAdmin();
  const { errors, value } = cleanTxInput(fd);
  if (errors.length) return { error: "Periksa kembali isian transaksi.", errors };

  const id = str(fd, "id");
  const original = id ? await db.getFinance(id) : null;
  if (id && !original) return { error: "Transaksi yang diedit tidak ditemukan." };

  let receipt = original?.receipt;
  const f = fd.get("receiptFile");
  if (f instanceof File && f.size > 0) {
    if (!RECEIPT_TYPES.includes(f.type)) return { error: "Nota harus foto (JPG/PNG/WEBP) atau PDF." };
    if (f.size > 5 * 1024 * 1024) return { error: "Ukuran nota maksimal 5 MB." };
    try {
      const saved = await db.saveReceipt(f);
      if (receipt) await db.deleteReceipt(receipt).catch(() => {});
      receipt = saved;
    } catch (e) {
      return { error: e instanceof Error ? e.message : "Gagal upload nota." };
    }
  } else if (str(fd, "removeReceipt") === "1" && receipt) {
    await db.deleteReceipt(receipt).catch(() => {});
    receipt = undefined;
  }

  const now = new Date().toISOString();
  await db.saveFinance({
    ...value,
    receipt,
    id: original?.id ?? randomUUID(),
    createdAt: original?.createdAt ?? now,
    updatedAt: now,
  });
  revalidatePath("/admin/keuangan");
  redirect(`/admin/keuangan?tersimpan=${value.type}`);
}

export async function deleteTxAction(fd: FormData) {
  await requireAdmin();
  const t = await db.getFinance(str(fd, "id"));
  if (t) {
    if (t.receipt) await db.deleteReceipt(t.receipt).catch(() => {});
    await db.deleteFinance(t.id);
  }
  revalidatePath("/admin/keuangan");
  redirect("/admin/keuangan?dihapus=1");
}

/* ---------------- FORM PENDAFTARAN ATLET (publik) ---------------- */

export type AthleteSignupState = { error?: string; errors?: string[]; values?: Record<string, string> };

export async function submitAthleteAction(_prev: AthleteSignupState, fd: FormData): Promise<AthleteSignupState> {
  const values: Record<string, string> = {};
  for (const k of ["name", "gender", "birthYear", "city", "community", "bio", "itraId", "phone"]) values[k] = str(fd, k);
  if (str(fd, "website")) redirect("/atlet/daftar?terkirim=1"); // jebakan bot

  const { errors, value } = cleanAthleteInput({ ...values, published: false });
  if (!value.city) errors.push("Kecamatan / kota wajib diisi.");
  if (!value.itraId) errors.push("ITRA ID wajib diisi (lihat cara mencarinya di bawah kolom).");
  if (!value.phone) errors.push("Nomor WhatsApp wajib diisi.");
  if (fd.get("consent") !== "on") errors.push("Centang persetujuan agar profilmu boleh ditampilkan.");
  if (errors.length) return { error: "Periksa kembali isian kamu.", errors, values };

  const all = await db.listAthletes().catch(() => null);
  if (!all) return { error: "Pendaftaran atlet belum bisa dipakai. Coba lagi nanti atau hubungi admin.", values };
  const dup = all.find((a) => (a.itraId && a.itraId === value.itraId) || (a.phone && a.phone === value.phone));
  if (dup)
    return {
      error: `Data ini sudah terdaftar atas nama “${dup.name}”. Kalau ingin mengubah data, hubungi admin ALTI Probolinggo.`,
      values,
    };
  if (all.filter((a) => a.pending).length >= 300)
    return { error: "Antrean pendaftaran sedang penuh. Coba lagi beberapa hari lagi atau hubungi admin.", values };

  let photo: string | undefined;
  try {
    photo = await uploadImage(fd, "photoFile");
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Gagal upload foto.", values };
  }
  const now = new Date().toISOString();
  const slug = await uniqueSlug(value.name);
  await db.saveAthlete({
    ...value,
    itra: undefined,
    note: undefined,
    published: false,
    ...(photo ? { photo } : {}),
    slug,
    source: "form",
    pending: true,
    consentAt: now,
    createdAt: now,
    updatedAt: now,
  });
  revalidatePath("/admin/atlet");
  redirect("/atlet/daftar?terkirim=1");
}

/* ---------------- EDIT DATA PESERTA (admin) ---------------- */

export type EditRegState = { error?: string; errors?: string[] };

const EDIT_FIELDS: { key: keyof Registration; label: string }[] = [
  { key: "full_name", label: "Nama lengkap" },
  { key: "bib_name", label: "Nama BIB" },
  { key: "gender", label: "Jenis kelamin" },
  { key: "birth_date", label: "Tanggal lahir" },
  { key: "city", label: "Kota" },
  { key: "community", label: "Komunitas" },
  { key: "email", label: "Email" },
  { key: "phone", label: "WhatsApp" },
  { key: "jersey_size", label: "Jersey" },
  { key: "blood_type", label: "Gol. darah" },
  { key: "medical_notes", label: "Riwayat medis" },
  { key: "emergency_name", label: "Kontak darurat" },
  { key: "emergency_relation", label: "Hubungan kontak darurat" },
  { key: "emergency_phone", label: "Nomor kontak darurat" },
];

export async function updateRegistrationAction(_prev: EditRegState, fd: FormData): Promise<EditRegState> {
  await requireAdmin();
  const code = str(fd, "code");
  const r = await db.getByCode(code);
  if (!r) return { error: "Pendaftaran tidak ditemukan." };

  const errors: string[] = [];
  const next: Partial<Registration> = {};
  for (const { key } of EDIT_FIELDS) (next as Record<string, string>)[key] = str(fd, key).slice(0, key === "medical_notes" ? 500 : 120);
  next.email = (next.email ?? "").toLowerCase();
  if (!next.full_name) errors.push("Nama lengkap wajib diisi.");
  if (next.gender !== "L" && next.gender !== "P") errors.push("Pilih jenis kelamin.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(next.birth_date ?? "") || Number.isNaN(Date.parse(next.birth_date!))) errors.push("Tanggal lahir belum benar.");
  if (next.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.email)) errors.push("Email tidak valid.");
  next.phone = normalizePhone(next.phone ?? "");
  if (!/^\d{9,15}$/.test(next.phone)) errors.push("Nomor WhatsApp belum benar.");
  if (next.emergency_phone) next.emergency_phone = normalizePhone(next.emergency_phone);
  const reason = str(fd, "reason").slice(0, 300);
  if (!reason) errors.push("Alasan perubahan wajib diisi (mis. joki / pakai data orang lain).");

  // NIK / paspor disimpan di answers
  const idKey = citizenKeys.id;
  const oldId = r.answers?.[idKey] ?? "";
  const newId = fd.has("id_number") ? str(fd, "id_number").replace(/\s/g, "").slice(0, 30) : oldId;
  if (errors.length) return { error: "Periksa kembali isian.", errors };

  const changes: EditLogEntry["changes"] = [];
  for (const { key, label } of EDIT_FIELDS) {
    const from = String(r[key] ?? "");
    const to = String(next[key] ?? "");
    if (from !== to) changes.push({ field: label, from, to });
  }
  if (newId !== oldId) changes.push({ field: "NIK / paspor", from: oldId, to: newId });
  if (!changes.length) return { error: "Tidak ada data yang berubah." };

  let log: EditLogEntry[] = [];
  try {
    log = JSON.parse(r.answers?.[EDIT_LOG_KEY] ?? "[]");
  } catch {}
  log.push({ at: new Date().toISOString(), reason, changes });
  const answers: Record<string, string> = { ...r.answers, [EDIT_LOG_KEY]: JSON.stringify(log.slice(-50)) };
  if (newId) answers[idKey] = newId;
  else delete answers[idKey];

  await db.updateRegistration(code, { ...next, answers });
  revalidateResults(r.event_slug);
  revalidatePath("/hasil");
  revalidatePath(`/event/${r.event_slug}/hasil/${r.bib ?? ""}`);
  revalidatePath("/admin");
  redirect(`/admin/${encodeURIComponent(code)}?diedit=1`);
}

/* ---------- Panitia / sweeper (e-sertifikat) ---------- */

export async function addCrewAction(fd: FormData) {
  await requireAdmin();
  const event = await getEventBySlug(str(fd, "slug"), true);
  if (!event) return;
  const role = str(fd, "role").replace(/\s+/g, " ").trim().slice(0, 40) || "Sweeper";
  const catId = str(fd, "category");
  const category = event.categories.some((c) => c.id === catId) ? catId : undefined;
  const names = str(fd, "names")
    .split(/\r?\n/)
    // buang nomor urut / bullet hasil copy dari WA: "1. Budi", "- Budi"
    .map((n) => n.replace(/^\s*(\d+[.)]|[-•*])\s*/, "").replace(/\s+/g, " ").trim().slice(0, 80))
    .filter(Boolean);
  const cur = event.crew ?? [];
  const seen = new Set(cur.map((c) => `${c.name.toLowerCase()}|${c.role.toLowerCase()}`));
  const add = [];
  for (const name of names) {
    const key = `${name.toLowerCase()}|${role.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    add.push({ id: randomUUID().replace(/-/g, "").slice(0, 10), name, role, ...(category ? { category } : {}) });
  }
  if (!add.length) return;
  await db.saveEvent({ ...event, crew: [...cur, ...add].slice(0, 300) });
  revalidatePath("/admin/hasil");
}

export async function deleteCrewAction(fd: FormData) {
  await requireAdmin();
  const event = await getEventBySlug(str(fd, "slug"), true);
  if (!event) return;
  const id = str(fd, "id");
  await db.saveEvent({ ...event, crew: (event.crew ?? []).filter((c) => c.id !== id) });
  revalidatePath("/admin/hasil");
  revalidatePath(`/event/${event.slug}/sertifikat/${id}`);
}
