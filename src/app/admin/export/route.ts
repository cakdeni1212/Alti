import { NextResponse, type NextRequest } from "next/server";
import { citizenOf, getCategory, showField } from "@/content/site";
import { getEventBySlug } from "@/lib/events";
import { db, statusLabel } from "@/lib/db";
import { isAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

function cell(v: unknown) {
  let s = String(v ?? "");
  // cegah formula injection di Excel
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET(req: NextRequest) {
  if (!(await isAdmin())) return new NextResponse("Unauthorized", { status: 401 });
  const slug = req.nextUrl.searchParams.get("event") ?? "";
  const event = await getEventBySlug(slug, true);
  if (!event) return new NextResponse("Event tidak ditemukan", { status: 404 });

  const rows = (await db.list(slug)).reverse();
  const header = [
    "No", "BIB", "Kode", "Status", "Kategori", "Nama Lengkap", "Nama BIB", "JK", "Tgl Lahir", "Email", "WhatsApp",
    "Kota", "Komunitas", "Jersey", "Gol Darah", "Riwayat Medis", "Kontak Darurat", "No Darurat", "Hubungan",
    "Harga", "Kode Unik", "Total Transfer", "Tgl Daftar", "Tgl Verifikasi", "Catatan Admin",
  ];
  const extra = event.form?.extra ?? [];
  const withId = showField(event, "identity") || rows.some((r) => citizenOf(r.answers).idNumber);
  if (event.wna) header.push("Kewarganegaraan", "Negara");
  if (withId) header.push("NIK / Paspor");
  header.push(...extra.map((x) => x.label));
  const lines = [header.map(cell).join(",")];
  rows.forEach((r, i) => {
    lines.push(
      [
        i + 1, r.bib ?? "", r.code, statusLabel[r.status], getCategory(event, r.category_id)?.name ?? r.category_id,
        r.full_name, r.bib_name, r.gender, r.birth_date, r.email, r.phone, r.city, r.community, r.jersey_size,
        r.blood_type, r.medical_notes, r.emergency_name, r.emergency_phone, r.emergency_relation,
        r.price, r.unique_code, r.amount, r.created_at, r.verified_at ?? "", r.admin_note,
        ...(event.wna ? [citizenOf(r.answers).wn, citizenOf(r.answers).country] : []),
        // tab di depan agar Excel tidak mengubah 16 digit NIK jadi format ilmiah
        ...(withId ? [citizenOf(r.answers).idNumber ? "\t" + citizenOf(r.answers).idNumber : ""] : []),
        ...extra.map((x) => r.answers?.[x.id] ?? ""),
      ]
        .map(cell)
        .join(","),
    );
  });

  const date = new Date().toISOString().slice(0, 10);
  // BOM agar Excel membaca UTF-8 dengan benar
  return new NextResponse("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="peserta-${slug}-${date}.csv"`,
    },
  });
}
