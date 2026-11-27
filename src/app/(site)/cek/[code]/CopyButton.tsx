"use client";

import { useState } from "react";

export function CopyButton({ text, light = false }: { text: string; light?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
      className={`rounded-md px-2 py-1 text-xs font-semibold transition ${
        light ? "bg-white/15 text-white hover:bg-white/25" : "bg-ink/5 text-ink/70 hover:bg-ink/10"
      }`}
    >
      {done ? "Tersalin ✓" : "Salin"}
    </button>
  );
}
