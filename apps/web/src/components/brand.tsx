export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden>
        <rect width="32" height="32" rx="9" fill="#3366ff" />
        <path d="M9 21.5 14 16l3.5 3.5L23 12" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="23" cy="12" r="2.2" fill="#ff6b4a" />
      </svg>
      <span className={`text-[17px] font-extrabold tracking-tight ${light ? "text-white" : "text-ink"}`}>CareerFlow</span>
    </span>
  );
}
