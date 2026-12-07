import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { getAthletes } from "@/lib/athletes";
import { byPi, itraUrl } from "@/lib/athlete";

export const dynamic = "force-dynamic";

function cell(v: unknown) {
  let s = String(v ?? "");
  // cegah formula injection di Excel
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET() {
  if (!(await isAdmin())) return new NextResponse("Unauthorized", { status: 401 });
  const year = String(new Date().getFullYear());
  const rows = (await getAthletes()).sort(byPi);
  const header = [
    "No", "Nama", "JK", "Tahun Lahir", "Kecamatan/Kota", "Komunitas", "WhatsApp", "ITRA ID", "Poin ITRA", "Level",
    "Rank Indonesia", "Rank Dunia", "Top Dunia (%)", "Race Finish (ITRA)", `Race ${year}`, "Total Jarak (km)",
    "Total Elevasi (m)", "Update ITRA", "Tampil di Website", "Link ITRA", "Catatan",
  ];
  const lines = [header.map(cell).join(",")];
  rows.forEach((a, i) => {
    const t = a.itra;
    lines.push(
      [
        i + 1, a.name, a.gender, a.birthYear ?? "", a.city, a.community, a.phone ? "\t" + a.phone : "",
        a.itraId ? `ITRA-${a.itraId}` : "", t?.pi ?? "", t?.level ?? "", t?.rankNational?.rank ?? "", t?.rankWorld?.rank ?? "",
        t?.worldTop ?? "", t?.finishedRaces ?? "", t?.results.filter((r) => r.date.startsWith(year)).length ?? 0,
        t?.totalDistanceKm ?? "", t?.totalElevationM ?? "", t?.updatedAt?.slice(0, 10) ?? "", a.published ? "Ya" : "Tidak",
        a.itraId ? itraUrl(a.itraId) : "", a.note ?? "",
      ]
        .map(cell)
        .join(","),
    );
  });
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="atlet-probolinggo-${date}.csv"`,
    },
  });
}
