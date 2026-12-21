"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = { href: string; label: string; icon: string };
const groups: Array<[string, Item[]]> = [
  ["", [
    { href: "/home", label: "Dashboard", icon: "M4 13h6V4H4zm10 7h6v-9h-6zM4 20h6v-4H4zm10-12h6V4h-6z" },
  ]],
  ["Job search", [
    { href: "/jobs", label: "Jobs", icon: "M9 6V4h6v2m-11 0h16v13H4zM4 12h16" },
    { href: "/applications", label: "Applications", icon: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6" },
    { href: "/questions", label: "Questions", icon: "M12 18h.01M9.1 9a3 3 0 1 1 4.2 2.7c-.8.4-1.3 1.1-1.3 2V14M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z" },
  ]],
  ["You", [
    { href: "/cv", label: "My CV", icon: "M6 2h9l5 5v15H6zM14 2v6h6M9 13h8M9 17h6" },
    { href: "/answers", label: "Saved answers", icon: "M5 4h14v16l-7-4-7 4z" },
    { href: "/profile", label: "Profile", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 9a8 8 0 0 1 16 0" },
  ]],
  ["Services", [
    { href: "/cv-review", label: "CV review", icon: "M4 20l4-1 11-11-3-3L5 16zM14 6l3 3" },
  ]],
  ["", [
    { href: "/settings", label: "Settings", icon: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2-1.2L14.5 3h-4l-.4 2.6a7.6 7.6 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7.6 7.6 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z" },
  ]],
];

export function Nav({ badges }: { badges: Record<string, number> }) {
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
      {groups.map(([title, items], gi) => (
        <div key={gi} className="flex gap-1 md:mb-3 md:flex-col">
          {title && <div className="hidden px-3 pb-1 pt-2 text-[11px] font-semibold uppercase text-white/40 md:block">{title}</div>}
          {items.map((it) => {
            const active = path === it.href || path.startsWith(it.href + "/");
            return (
              <Link key={it.href} href={it.href} className={`flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-semibold transition ${active ? "bg-brand-500 text-white" : "text-white/70 hover:bg-white/10 hover:text-white"}`}>
                <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d={it.icon} />
                </svg>
                <span>{it.label}</span>
                {!!badges[it.href] && <span className="ml-auto rounded-full bg-accent px-1.5 text-xs font-bold text-white">{badges[it.href]}</span>}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
