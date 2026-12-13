import "server-only";
import { bibParts, certLabelDefaults, certParts, defaultCert, optionalFields, sponsorTiers, type BibPart, type CertLabel, type CertPart, type Category, type EventItem, type ExtraField, type OptionalField } from "@/content/site";
import { tanggal } from "@/lib/format";
import { cleanPayment } from "@/lib/payment";

export function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

const txt = (v: unknown, max = 500) => String(v ?? "").trim().slice(0, max);
const num = (v: unknown) => {
  const n = Number(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};
const optNum = (v: unknown) => (v === "" || v === null || v === undefined ? undefined : num(v));
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);

function cleanBibDesign(v: unknown): EventItem["bibDesign"] {
  const d = (v ?? {}) as Record<string, unknown>;
  const hide = (Array.isArray(d.hide) ? d.hide : []).filter((x): x is BibPart => typeof x === "string" && x in bibParts);
  const theme = (["kaldera", "malam", "terang", "custom"] as const).find((t) => t === d.theme) ?? "kaldera";
  return {
    theme,
    ...(theme === "custom" && txt(d.bg) ? { bg: txt(d.bg, 300) } : {}),
    ...(d.text === "dark" ? { text: "dark" as const } : { text: "light" as const }),
    ...(txt(d.footer) ? { footer: txt(d.footer, 60) } : {}),
    ...(hide.length ? { hide } : {}),
  };
}

function cleanCert(v: unknown): EventItem["certificate"] {
  if (!v || typeof v !== "object") return undefined;
  const d = v as Record<string, unknown>;
  const clamp = (x: unknown, lo: number, hi: number, def: number) => {
    const n = Number(x);
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : def;
  };
  const bg = txt(d.bg, 300);
  const color = typeof d.color === "string" && /^#[0-9a-f]{6}$/i.test(d.color) ? d.color : defaultCert.color;
  const hide = (Array.isArray(d.hide) ? d.hide : []).filter((x): x is CertPart => typeof x === "string" && x in certParts);
  const labels: Partial<Record<CertLabel, string>> = {};
  if (d.labels && typeof d.labels === "object")
    for (const [k, v] of Object.entries(d.labels as Record<string, unknown>)) {
      const t = txt(v, 40);
      if (k in certLabelDefaults && t) labels[k as CertLabel] = t;
    }
  return {
    ...(/^(\/|https:\/\/)/.test(bg) ? { bg } : {}),
    color,
    nameY: clamp(d.nameY, 5, 95, defaultCert.nameY),
    detailY: clamp(d.detailY, 5, 95, defaultCert.detailY),
    size: clamp(d.size, 60, 160, 100),
    ...(hide.length ? { hide } : {}),
    ...(Object.keys(labels).length ? { labels } : {}),
  };
}

function cleanSponsors(v: unknown, errors: string[]): NonNullable<EventItem["sponsors"]> {
  const list = Array.isArray(v) ? (v as Record<string, unknown>[]) : [];
  return list.slice(0, 40).map((s, i) => {
    const name = txt(s.name, 80);
    if (!name) errors.push(`Sponsor ${i + 1}: nama wajib diisi.`);
    let url = txt(s.url, 300);
    if (url && !/^https?:\/\//i.test(url)) url = `https://${url}`;
    const rawLogo = txt(s.logo, 300);
    const logo = /^(\/|https:\/\/)/.test(rawLogo) ? rawLogo : "";
    const tier = (Object.keys(sponsorTiers) as (keyof typeof sponsorTiers)[]).find((t) => t === s.tier) ?? "sponsor";
    return { name, tier, onBib: s.onBib === true, ...(logo ? { logo } : {}), ...(url ? { url } : {}) };
  });
}

/**
 * Validasi & rapikan data event dari form admin.
 * Mengembalikan event bersih atau daftar pesan error.
 */
export function cleanEvent(raw: Record<string, unknown>): { event?: EventItem; errors: string[] } {
  const errors: string[] = [];
  const title = txt(raw.title, 120);
  if (!title) errors.push("Judul event wajib diisi.");

  const date = txt(raw.date, 10);
  if (date && !isDate(date)) errors.push("Format tanggal event tidak valid.");
  const ph = num(raw.payHours === "" || raw.payHours === undefined ? 24 : raw.payHours);
  const payHours = Number.isInteger(ph) && ph >= 0 && ph <= 720 ? ph : 24;
  const wm = num(raw.waitlistMax || 0);
  const waitlistMax = Number.isInteger(wm) && wm > 0 && wm <= 5000 ? wm : undefined;
  const closesAt = txt(raw.closesAt, 10);
  if (closesAt && !isDate(closesAt)) errors.push("Format tanggal tutup pendaftaran tidak valid.");

  const rawCats = Array.isArray(raw.categories) ? (raw.categories as Record<string, unknown>[]) : [];
  if (rawCats.length === 0) errors.push("Minimal harus ada 1 kategori.");
  const usedIds = new Set<string>();
  const categories: Category[] = rawCats.map((c, i) => {
    const label = `Kategori ${i + 1}`;
    const name = txt(c.name, 80);
    if (!name) errors.push(`${label}: nama wajib diisi.`);
    const distanceKm = num(c.distanceKm);
    if (!(distanceKm > 0)) errors.push(`${label}: jarak harus lebih dari 0.`);
    const elevationM = num(c.elevationM || 0);
    const cutoffHours = num(c.cutoffHours || 0);
    const price = num(c.price);
    if (!(price >= 0)) errors.push(`${label}: biaya tidak valid.`);
    const priceWna = raw.wna === true ? optNum(c.priceWna) : undefined;
    if (priceWna !== undefined && !(priceWna >= 0)) errors.push(`${label}: biaya WNA tidak valid.`);
    const quota = num(c.quota);
    if (!(quota >= 1) || !Number.isInteger(quota)) errors.push(`${label}: kuota minimal 1 (angka bulat).`);
    const minAge = optNum(c.minAge);
    const maxAge = optNum(c.maxAge);
    if ((minAge !== undefined && !(minAge >= 0)) || (maxAge !== undefined && !(maxAge > 0)))
      errors.push(`${label}: batas usia tidak valid.`);
    if (minAge !== undefined && maxAge !== undefined && minAge > maxAge)
      errors.push(`${label}: usia minimal lebih besar dari maksimal.`);

    let id = txt(c.id, 60) || slugify(name) || `kategori-${i + 1}`;
    while (usedIds.has(id)) id = `${id}-${i + 1}`;
    usedIds.add(id);

    return {
      id,
      name,
      distanceKm,
      elevationM: elevationM >= 0 ? elevationM : 0,
      cutoffHours: cutoffHours >= 0 ? cutoffHours : 0,
      ...(minAge !== undefined ? { minAge } : {}),
      ...(maxAge !== undefined ? { maxAge } : {}),
      price: Math.round(price),
      ...(priceWna !== undefined ? { priceWna: Math.round(priceWna) } : {}),
      quota,
      description: txt(c.description, 600),
      facilities: (Array.isArray(c.facilities) ? c.facilities : [])
        .map((f) => txt(f, 120))
        .filter(Boolean)
        .slice(0, 20),
    };
  });

  const lines = (v: unknown, max = 40) =>
    (Array.isArray(v) ? v : [])
      .map((x) => (typeof x === "object" && x ? x : { v: x }) as Record<string, unknown>)
      .slice(0, max);

  const rundown = lines(raw.rundown)
    .map((r) => ({ time: txt(r.time, 20), activity: txt(r.activity, 200) }))
    .filter((r) => r.time || r.activity);
  const rules = (Array.isArray(raw.rules) ? raw.rules : []).map((r) => txt(r, 300)).filter(Boolean).slice(0, 30);
  const faq = lines(raw.faq)
    .map((f) => ({ q: txt(f.q, 200), a: txt(f.a, 1000) }))
    .filter((f) => f.q && f.a);

  let route: EventItem["route"];
  const r = raw.route as Record<string, unknown> | null | undefined;
  if (r && typeof r === "object") {
    route = {
      name: txt(r.name, 100) || title,
      image: txt(r.image, 300),
      distance: txt(r.distance, 40),
      elevation: txt(r.elevation, 40),
      checkpoints: lines(r.checkpoints)
        .map((c) => ({ name: txt(c.name, 80), km: txt(c.km, 20), ...(txt(c.note) ? { note: txt(c.note, 160) } : {}) }))
        .filter((c) => c.name),
    };
  }

  // Formulir pendaftaran
  const rf = (raw.form ?? {}) as Record<string, unknown>;
  const hidden = (Array.isArray(rf.hidden) ? rf.hidden : []).filter((k): k is OptionalField =>
    Object.prototype.hasOwnProperty.call(optionalFields, String(k)),
  );
  const usedX = new Set<string>();
  const extra: ExtraField[] = lines(rf.extra, 20).map((x, i) => {
    const label = txt(x.label, 120);
    if (!label) errors.push(`Pertanyaan tambahan ${i + 1}: judul wajib diisi.`);
    const type = (["text", "url", "textarea", "select"] as const).includes(x.type as ExtraField["type"])
      ? (x.type as ExtraField["type"])
      : "text";
    const options = (Array.isArray(x.options) ? x.options : []).map((o) => txt(o, 100)).filter(Boolean).slice(0, 30);
    if (type === "select" && options.length < 2) errors.push(`Pertanyaan "${label || i + 1}": isi minimal 2 pilihan jawaban.`);
    let id = txt(x.id, 40) || slugify(label).replace(/-/g, "_").slice(0, 40) || `q${i + 1}`;
    while (usedX.has(id)) id = `${id}_${i + 1}`;
    usedX.add(id);
    return {
      id,
      label,
      type,
      required: x.required === true,
      ...(txt(x.help) ? { help: txt(x.help, 200) } : {}),
      ...(txt(x.placeholder) ? { placeholder: txt(x.placeholder, 120) } : {}),
      ...(type === "select" ? { options } : {}),
    };
  });

  // Timing
  const bibPrefix = txt(raw.bibPrefix, 2).toUpperCase().replace(/[^A-Z]/g, "");
  const rt = (raw.timing ?? {}) as Record<string, unknown>;
  const pin = txt(rt.pin, 8).replace(/\D/g, "");
  if (pin && pin.length < 4) errors.push("PIN petugas scan minimal 4 angka.");
  const usedCp = new Set<string>();
  const timingCps = lines(rt.checkpoints, 20)
    .map((c, i) => {
      const name = txt(c.name, 60);
      let id = txt(c.id, 40) || slugify(name) || `cp${i + 1}`;
      while (usedCp.has(id)) id = `${id}-${i + 1}`;
      usedCp.add(id);
      return { id, name, ...(txt(c.km) ? { km: txt(c.km, 20) } : {}) };
    })
    .filter((c) => c.name);

  const sponsors = cleanSponsors(raw.sponsors, errors);
  const pay = raw.payment ? cleanPayment(raw.payment) : { errors: [] as string[] };
  errors.push(...pay.errors);

  if (errors.length) return { errors };

  const event: EventItem = {
    slug: txt(raw.slug, 60),
    title,
    subtitle: txt(raw.subtitle, 200),
    date: date || null,
    dateLabel: txt(raw.dateLabel, 60) || (date ? tanggal(date) : "Tanggal menyusul"),
    location: txt(raw.location, 150),
    meetingPoint: txt(raw.meetingPoint, 150),
    gatherTime: txt(raw.gatherTime, 30),
    description: txt(raw.description, 3000),
    published: raw.published !== false,
    poster: txt(raw.poster, 300) || undefined,
    registration: {
      open: raw.registrationOpen === true,
      closesAt: closesAt || null,
      payHours,
      ...(raw.waitlist === true ? { waitlist: true } : {}),
      ...(raw.waitlist === true && waitlistMax ? { waitlistMax } : {}),
    },
    categories,
    rundown,
    rules,
    faq,
    form: { hidden, extra },
    ...(txt(raw.paidTitle, 80) || txt(raw.paidBody, 2000)
      ? { paidMessage: { title: txt(raw.paidTitle, 80) || undefined, body: txt(raw.paidBody, 2000) || undefined } }
      : {}),
    ...(bibPrefix ? { bibPrefix } : {}),
    bibDesign: cleanBibDesign(raw.bibDesign),
    ...(cleanCert(raw.certificate) ? { certificate: cleanCert(raw.certificate) } : {}),
    sponsors,
    ...(raw.wna === true ? { wna: true } : {}),
    ...(pay.payment ? { payment: pay.payment } : {}),
    timing: { ...(pin ? { pin } : {}), checkpoints: timingCps },
    ...(route ? { route } : {}),
  };
  return { event, errors };
}
