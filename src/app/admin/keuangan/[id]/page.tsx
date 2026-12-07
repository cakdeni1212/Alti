import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { getAllEvents } from "@/lib/events";
import { deleteTxAction } from "@/app/actions";
import { typeLabel } from "@/lib/finance";
import { AdminBar } from "../../AdminBar";
import { TxForm } from "./TxForm";
import { ConfirmButton } from "./ConfirmButton";

export const dynamic = "force-dynamic";

export default async function TxPage({ params, searchParams }: PageProps<"/admin/keuangan/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const { jenis } = await searchParams;
  const isNew = id === "baru";
  const tx = isNew ? null : await db.getFinance(id).catch(() => null);
  if (!isNew && !tx) notFound();
  const type = tx?.type ?? (jenis === "out" ? "out" : "in");
  const events = (await getAllEvents()).map((e) => ({ slug: e.slug, title: e.title }));

  return (
    <>
      <AdminBar />
      <div className="mx-auto max-w-3xl px-5 py-8">
        <Link href="/admin/keuangan" className="text-sm text-ink/60 hover:text-ink">← Keuangan</Link>
        <h1 className="mt-2 text-4xl font-bold">{isNew ? `Catat ${typeLabel[type].toLowerCase()}` : `Edit ${typeLabel[type].toLowerCase()}`}</h1>
        <TxForm tx={tx} initialType={type} events={events} />
        {tx && (
          <form action={deleteTxAction} className="mt-8 border-t border-ink/10 pt-6">
            <input type="hidden" name="id" value={tx.id} />
            <ConfirmButton message="Hapus transaksi ini? Nota yang terlampir ikut terhapus dan tidak bisa dikembalikan.">
              Hapus transaksi
            </ConfirmButton>
          </form>
        )}
      </div>
    </>
  );
}
