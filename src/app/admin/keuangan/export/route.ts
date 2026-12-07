import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { getAllEvents } from "@/lib/events";
import { getLedger } from "@/lib/finance-server";
import { totals } from "@/lib/finance";
import { applyFilter, readFilter } from "../filter";

export const dynamic = "force-dynamic";

function cell(v: unknown) {
  let s = String(v ?? "");
  if (typeof v !== "number" && /^[=+\-@]/.test(s)) s = "'" + s; // cegah formula injection di Excel
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET(req: Request) {
  if (!(await isAdmin())) return new NextResponse("Unauthorized", { status: 401 });
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const f = readFilter(sp);
  const [ledger, events] = await Promise.all([getLedger(), getAllEvents()]);
  // urut lama → baru supaya saldo berjalan masuk akal
  const rows = applyFilter(ledger, f).sort((a, b) => a.date.localeCompare(b.date));
  const title = (slug?: string) => (slug ? (events.find((e) => e.slug === slug)?.title ?? slug) : "Kas umum");
  const lines = [["No", "Tanggal", "Jenis", "Kategori", "Keterangan", "Event", "Masuk", "Keluar", "Saldo berjalan", "Nota"].map(cell).join(",")];
  let run = 0;
  rows.forEach((r, i) => {
    run += r.type === "in" ? r.amount : -r.amount;
    lines.push(
      [i + 1, r.date, r.type === "in" ? "Pemasukan" : "Pengeluaran", r.category, r.note + (r.auto ? " (otomatis)" : ""), title(r.eventSlug),
        r.type === "in" ? r.amount : "", r.type === "out" ? r.amount : "", run, r.receipt ? "Ada" : ""]
        .map(cell)
        .join(","),
    );
  });
  const t = totals(rows);
  lines.push(["", "", "", "", "TOTAL", "", t.income, t.expense, t.balance, ""].map(cell).join(","));
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="keuangan-alti-${f.year}-${date}.csv"`,
    },
  });
}
