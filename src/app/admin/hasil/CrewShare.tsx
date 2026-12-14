"use client";

import { useState } from "react";

/** Salin link / kirim via WA untuk sertifikat panitia */
export function CrewShare({ path, text }: { path: string; text: string }) {
  const [done, setDone] = useState(false);
  const cls = "rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-ink/15 hover:bg-sand";
  return (
    <>
      <button
        type="button"
        className={cls}
        onClick={async () => {
          await navigator.clipboard.writeText(location.origin + path);
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        }}
      >
        {done ? "Tersalin ✓" : "Salin link"}
      </button>
      <button
        type="button"
        className={cls}
        onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${location.origin}${path}`)}`, "_blank")}
      >
        WA
      </button>
    </>
  );
}
