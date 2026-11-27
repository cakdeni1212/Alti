"use client";

import { useRouter } from "next/navigation";

export function EventSelect({
  value,
  options,
  basePath = "/admin",
}: {
  value: string;
  options: { slug: string; title: string }[];
  basePath?: string;
}) {
  const router = useRouter();
  return (
    <select
      value={value}
      onChange={(e) => router.push(`${basePath}?event=${e.target.value}`)}
      className="font-display -ml-1 mt-1 max-w-full cursor-pointer bg-transparent text-3xl font-bold outline-none"
      aria-label="Pilih event"
    >
      {options.map((o) => (
        <option key={o.slug} value={o.slug}>{o.title}</option>
      ))}
    </select>
  );
}
