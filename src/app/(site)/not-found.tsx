import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-5 py-24 text-center">
      <p className="font-display text-kaldera text-8xl font-extrabold">404</p>
      <h1 className="mt-2 text-3xl font-bold">Kamu keluar jalur</h1>
      <p className="mt-2 text-ink/60">Halaman atau kode registrasi tidak ditemukan.</p>
      <Link href="/" className="btn-primary mt-6">Kembali ke beranda</Link>
    </div>
  );
}
