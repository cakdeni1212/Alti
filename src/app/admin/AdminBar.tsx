import Link from "next/link";
import { logoutAction } from "@/app/actions";
import { useSupabase } from "@/lib/db";
import { Logo } from "@/components/Logo";

export function AdminBar() {
  return (
    <header className="bg-ink text-white">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-5">
        <Link href="/admin" className="flex items-center gap-3">
          <Logo light />
          <span className="chip bg-white/10 text-white/80">Admin</span>
        </Link>
        <div className="flex items-center gap-3 text-sm">
          {!useSupabase && (
            <span className="chip hidden bg-amber-300 text-amber-950 sm:inline-flex" title="Data disimpan di folder .data — hanya untuk uji coba">
              Mode lokal
            </span>
          )}
          <Link href="/admin" className="text-white/70 hover:text-white">Pendaftar</Link>
          <Link href="/admin/event" className="text-white/70 hover:text-white">Event</Link>
          <Link href="/admin/hasil" className="text-white/70 hover:text-white">Hasil</Link>
          <Link href="/admin/pengaturan" className="text-white/70 hover:text-white">Pengaturan</Link>
          <Link href="/" className="hidden text-white/70 hover:text-white sm:inline">Lihat website</Link>
          <form action={logoutAction}>
            <button className="rounded-full border border-white/25 px-3 py-1 text-white/85 hover:bg-white/10">Keluar</button>
          </form>
        </div>
      </div>
    </header>
  );
}
