import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { AdminBar } from "../../AdminBar";
import { EventForm } from "../EventForm";

export default async function NewEventPage() {
  await requireAdmin();
  return (
    <>
      <AdminBar />
      <div className="mx-auto max-w-4xl px-5 pt-8">
        <Link href="/admin/event" className="text-sm text-ink/60 hover:text-ink">← Daftar event</Link>
        <h1 className="mt-2 text-4xl font-bold">Tambah event</h1>
        <p className="mt-1 text-ink/60">Isi data event. Kolom bertanda * wajib diisi, sisanya bisa dilengkapi nanti.</p>
        <div className="mt-6">
          <EventForm />
        </div>
      </div>
    </>
  );
}
