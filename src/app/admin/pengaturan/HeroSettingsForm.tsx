"use client";

import { useState } from "react";
import { saveHeroSettingsAction } from "@/app/actions";

type Props = { previewSrc: string; opacity: number; interval: number; multiple: boolean };

export function HeroSettingsForm({ previewSrc, opacity, interval, multiple }: Props) {
  const [op, setOp] = useState(Math.round(opacity * 100));
  const [iv, setIv] = useState(interval);
  const dirty = op !== Math.round(opacity * 100) || iv !== interval;

  return (
    <form action={saveHeroSettingsAction} className="card overflow-hidden">
      <div className="bg-kaldera relative h-44 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={previewSrc} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ opacity: op / 100 }} />
        <div className="relative p-5 text-white">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-white/80">Pratinjau</div>
          <div className="font-display mt-1 text-3xl font-extrabold uppercase leading-none">Playon Mubeng<br />Kaldera Bromo</div>
        </div>
      </div>
      <div className="space-y-5 p-5">
        <div>
          <div className="flex justify-between text-sm">
            <label htmlFor="opacity" className="font-medium">Kejelasan foto</label>
            <span className="font-semibold">{op}%</span>
          </div>
          <input id="opacity" name="opacity" type="range" min={5} max={80} value={op} onChange={(e) => setOp(Number(e.target.value))} className="mt-2 w-full accent-ember" />
          <div className="flex justify-between text-xs text-ink/45"><span>Samar</span><span>Jelas</span></div>
        </div>
        <div className={multiple ? "" : "opacity-50"}>
          <div className="flex justify-between text-sm">
            <label htmlFor="interval" className="font-medium">Ganti foto tiap</label>
            <span className="font-semibold">{iv} detik</span>
          </div>
          <input id="interval" name="interval" type="range" min={3} max={30} value={iv} onChange={(e) => setIv(Number(e.target.value))} className="mt-2 w-full accent-ember" />
          {!multiple && <p className="text-xs text-ink/45">Berlaku jika ada 2 foto atau lebih.</p>}
        </div>
        <button disabled={!dirty} className="btn-primary w-full">{dirty ? "Simpan pengaturan" : "Tersimpan"}</button>
      </div>
    </form>
  );
}
