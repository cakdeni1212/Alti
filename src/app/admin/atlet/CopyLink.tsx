"use client";

import { useState } from "react";

export function CopyLink({ path }: { path: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(location.origin + path);
        setDone(true);
        setTimeout(() => setDone(false), 2000);
      }}
      className="rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-ink/15 hover:bg-sand"
    >
      {done ? "Tersalin ✓" : "Salin link"}
    </button>
  );
}
