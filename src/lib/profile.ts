import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import { defaultProfile, type ContactInfo, type OrgProfile, type PengurusItem } from "@/content/site";
import { normalizePhone } from "@/lib/format";

/** Profil organisasi: pengaturan admin, kalau kosong pakai isian contoh */
export const getProfile = cache(async (): Promise<OrgProfile> => {
  let p: Partial<OrgProfile> | undefined;
  try {
    p = (await db.getSettings()).profile;
  } catch {
    p = undefined;
  }
  return {
    contact: { ...defaultProfile.contact, ...p?.contact },
    pengurus: p?.pengurus ?? defaultProfile.pengurus,
    about: p?.about || defaultProfile.about,
    vision: p?.vision || defaultProfile.vision,
    missions: p?.missions?.length ? p.missions : defaultProfile.missions,
  };
});

/** Nomor WA tampilan: 6281234567890 → 0812-3456-7890 */
export function phoneLabel(p: string) {
  const local = p.startsWith("62") ? "0" + p.slice(2) : p;
  return local.replace(/^(\d{4})(\d{4})(\d{1,5})$/, "$1-$2-$3");
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Validasi isian form Kontak & pengurus */
export function cleanProfile(raw: unknown): { profile: OrgProfile; errors: string[] } {
  const r = (raw ?? {}) as Record<string, unknown>;
  const c = (r.contact ?? {}) as Record<string, unknown>;
  const errors: string[] = [];

  const wa = normalizePhone(str(c.whatsapp, 30));
  if (!/^62\d{8,13}$/.test(wa)) errors.push("Nomor WhatsApp admin belum benar (contoh 0812xxxxxxx).");
  const instagram = str(c.instagram, 60).replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/.*$/, "");
  const strava = str(c.strava, 300);
  if (strava && !/^https?:\/\//.test(strava)) errors.push("Link Strava harus diawali https://");
  const email = str(c.email, 120);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push("Format email belum benar.");

  const contact: ContactInfo = {
    whatsapp: wa,
    whatsappLabel: phoneLabel(wa),
    instagram,
    strava,
    email,
    address: str(c.address, 300),
  };

  const list = Array.isArray(r.pengurus) ? r.pengurus.slice(0, 40) : [];
  const pengurus: PengurusItem[] = [];
  list.forEach((x, i) => {
    const o = (x ?? {}) as Record<string, unknown>;
    const name = str(o.name, 80);
    const role = str(o.role, 80);
    if (!name && !role) return;
    if (!name || !role) errors.push(`Pengurus #${i + 1}: isi nama dan jabatan.`);
    const photo = str(o.photo, 300);
    pengurus.push({ name, role, ...(photo.startsWith("/") || photo.startsWith("https://") ? { photo } : {}) });
  });

  const missions = (Array.isArray(r.missions) ? r.missions : [])
    .map((m) => str(m, 300))
    .filter(Boolean)
    .slice(0, 12);

  return {
    profile: { contact, pengurus, about: str(r.about, 2000), vision: str(r.vision, 600), missions },
    errors,
  };
}
