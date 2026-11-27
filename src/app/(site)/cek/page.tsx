import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { LookupForm } from "./LookupForm";

export const metadata: Metadata = { title: "Cek Pendaftaran" };

export default function CekPage() {
  return (
    <>
      <PageHero eyebrow="Peserta" title="Cek pendaftaran">
        Lihat status pembayaran atau upload bukti transfer pakai kode registrasi dan nomor WhatsApp kamu.
      </PageHero>
      <div className="mx-auto max-w-md px-5 py-12">
        <LookupForm />
      </div>
    </>
  );
}
