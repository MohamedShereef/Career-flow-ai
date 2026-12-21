import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/brand";
import { getCurrentUser } from "@/lib/session";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getCurrentUser()) redirect("/home");
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-night p-10 lg:flex">
        <Link href="/"><Logo light /></Link>
        <div>
          <p className="text-3xl font-extrabold leading-tight text-white">Upload your CV once. Get a tailored application for every job that fits.</p>
          <p className="mt-4 text-white/70">You review, you tick the consent boxes, you press Submit.</p>
        </div>
        <p className="text-sm text-white/50">Each account sees only its own data.</p>
      </div>
      <div className="flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden"><Link href="/"><Logo /></Link></div>
          <div className="card p-6">{children}</div>
        </div>
      </div>
    </div>
  );
}
