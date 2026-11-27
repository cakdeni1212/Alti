import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { Logo } from "@/components/Logo";
import { LoginForm } from "./LoginForm";

export default async function LoginPage() {
  if (await isAdmin()) redirect("/admin");
  return (
    <div className="bg-ink contour flex min-h-screen items-center justify-center px-5">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center"><Logo light size="lg" /></div>
        <div className="card p-6">
          <h1 className="text-3xl font-bold">Admin panitia</h1>
          <p className="mt-1 text-sm text-ink/60">Masuk untuk mengelola pendaftar.</p>
          <LoginForm />
        </div>
      </div>
    </div>
  );
}
