import Link from "next/link";
import { answers } from "@careerflow/core";
import { logoutAction } from "@/actions/auth";
import { Logo } from "@/components/brand";
import { Nav } from "@/components/nav";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const open = await answers.openQuestionCount(db(), user.id);
  const initials = (user.displayName ?? user.email).split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="bg-night px-3 py-3 md:sticky md:top-0 md:flex md:h-screen md:w-64 md:shrink-0 md:flex-col md:px-4 md:py-5">
        <Link href="/home" className="mb-6 hidden px-2 md:block"><Logo light /></Link>
        <Nav badges={{ "/questions": open }} />
        <div className="mt-auto hidden border-t border-white/10 pt-4 md:block">
          <div className="flex items-center gap-3 px-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-night-500 text-sm font-bold text-white">{initials}</span>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-white">{user.displayName ?? user.email}</div>
              <div className="truncate text-xs text-white/50">{user.email}</div>
            </div>
          </div>
          <form action={logoutAction} className="mt-3 px-2">
            <button className="text-sm font-semibold text-white/60 hover:text-white">Sign out</button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6 md:px-10 md:py-9">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
