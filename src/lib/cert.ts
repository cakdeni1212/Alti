/** Logika sertifikat yang dipakai di browser & server */
import { certLabelDefaults, type CertDesign, type CertLabel, type CertPart } from "@/content/site";

export type CertData = {
  name: string;
  kind: "finisher" | "peserta" | "crew";
  /** Untuk kind "crew": peran (Sweeper, Marshal, …) — menggantikan label FINISHER */
  role?: string;
  category: string;
  time?: string;
  rank?: string;
  genderRank?: string;
  pace?: string;
  bib?: string;
};

/** Baris teks keterangan di bawah nama (dipakai tampilan HTML & gambar PNG) */
export function certLines(d: CertData, design: Pick<CertDesign, "hide" | "labels"> = {}) {
  const hide = design.hide ?? [];
  const on = (p: CertPart) => !hide.includes(p);
  const L = (k: CertLabel) => design.labels?.[k]?.trim() || certLabelDefaults[k];
  if (d.kind === "crew") return [[(d.role || "Panitia").toUpperCase(), d.category.toUpperCase()].filter(Boolean).join("  ·  ")];
  const line1 = [on("label") && (d.kind === "finisher" ? L("finisher") : L("peserta")), on("category") && d.category.toUpperCase()]
    .filter(Boolean)
    .join("  ·  ");
  const line2 = [
    d.kind === "finisher" && on("time") && d.time && `${L("time")} ${d.time}`,
    d.kind === "finisher" && on("rank") && d.rank && `${L("rank")} ${d.rank}`,
    d.kind === "finisher" && on("genderRank") && d.genderRank && `${L("genderRank")} ${d.genderRank}`,
    d.kind === "finisher" && on("pace") && d.pace && `${L("pace")} ${d.pace}`,
    on("bib") && d.bib && `${L("bib")} ${d.bib}`,
  ]
    .filter(Boolean)
    .join("   ·   ");
  return [line1, line2].filter(Boolean);
}

/** Nama panjang otomatis diperkecil supaya muat satu baris */
export const nameFit = (name: string) => Math.min(1, 24 / Math.max(name.length, 1));

export const SIZE = { name: 5.6, line1: 2.0, line2: 1.7, gap: 3.0 }; // satuan: % lebar sertifikat

/** PDF satu halaman A4 mendatar berisi satu gambar JPEG (tanpa library) */
export function jpegToPdfBytes(img: Uint8Array, w: number, h: number): Uint8Array {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let len = 0;
  const push = (b: Uint8Array | string) => {
    const u = typeof b === "string" ? enc.encode(b) : b;
    parts.push(u);
    len += u.length;
  };
  const obj = (n: number, body: string) => {
    offsets[n] = len;
    push(`${n} 0 obj\n${body}\nendobj\n`);
  };
  const PW = 842, PH = 595; // A4 landscape (pt)
  const content = `q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`;
  push("%PDF-1.4\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  offsets[4] = len;
  push(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>\nstream\n`);
  push(img);
  push("\nendstream\nendobj\n");
  obj(5, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  const xref = len;
  push(`xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`);
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  const out = new Uint8Array(len);
  let o = 0;
  for (const part of parts) {
    out.set(part, o);
    o += part.length;
  }
  return out;
}

