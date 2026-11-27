export function Steps({ current }: { current: 1 | 2 | 3 | 4 }) {
  const steps = ["Pilih kategori", "Isi data", "Bayar & upload bukti"];
  return (
    <ol className="mt-6 flex flex-wrap gap-2 text-sm">
      {steps.map((s, i) => {
        const n = i + 1;
        const state = n < current ? "done" : n === current ? "now" : "next";
        return (
          <li
            key={s}
            className={`flex items-center gap-2 rounded-full px-3 py-1.5 ${
              state === "now" ? "bg-ink text-white" : state === "done" ? "bg-emerald-100 text-emerald-800" : "bg-white text-ink/50 ring-1 ring-ink/10"
            }`}
          >
            <span className="font-semibold">{state === "done" ? "✓" : n}</span> {s}
          </li>
        );
      })}
    </ol>
  );
}
