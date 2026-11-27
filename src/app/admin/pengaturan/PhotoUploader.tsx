"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { uploadHeroPhotoAction } from "@/app/actions";
import { shrinkImage as shrink } from "@/lib/shrink-image";

export function PhotoUploader() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [credit, setCredit] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [errors, setErrors] = useState<string[]>([]);

  async function upload() {
    setBusy(true);
    setErrors([]);
    const errs: string[] = [];
    for (let i = 0; i < files.length; i++) {
      setProgress(`Mengupload ${i + 1} dari ${files.length}…`);
      try {
        const fd = new FormData();
        fd.set("photo", await shrink(files[i]));
        fd.set("credit", credit);
        const res = await uploadHeroPhotoAction(fd);
        if (res.error) errs.push(res.error);
      } catch {
        errs.push(`${files[i].name}: gagal diupload.`);
      }
    }
    setErrors(errs);
    setProgress(errs.length ? "" : `${files.length} foto berhasil diupload ✓`);
    setFiles([]);
    setCredit("");
    if (input.current) input.current.value = "";
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="mt-4 space-y-3">
      <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-ink/15 bg-sand/60 px-4 py-8 text-center text-sm transition hover:border-dusk/50">
        <span className="text-3xl">🏔️</span>
        <span className="font-medium">{files.length ? `${files.length} foto dipilih` : "Pilih satu atau beberapa foto"}</span>
        <span className="text-xs text-ink/50">{files.length ? files.map((f) => f.name).join(", ") : "Klik untuk memilih"}</span>
        <input
          ref={input}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(e) => {
            setFiles(Array.from(e.target.files ?? []));
            setProgress("");
            setErrors([]);
          }}
        />
      </label>
      <div>
        <label htmlFor="credit" className="label">Keterangan / kredit foto (opsional)</label>
        <input
          id="credit"
          value={credit}
          onChange={(e) => setCredit(e.target.value)}
          maxLength={120}
          placeholder="mis. Foto: Tim Dokumentasi ALTI — Latber Chapter I"
          className="input"
        />
      </div>
      {errors.map((e) => <p key={e} className="text-sm text-ember">{e}</p>)}
      {progress && <p className="text-sm text-ink/70">{progress}</p>}
      <button onClick={upload} disabled={busy || files.length === 0} className="btn-primary w-full py-3">
        {busy ? "Mengupload…" : "Upload foto"}
      </button>
    </div>
  );
}
