import type { Metadata } from "next";

export const metadata: Metadata = { title: "Admin Panitia", robots: { index: false, follow: false } };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <div className="min-h-full bg-sand">{children}</div>;
}
