import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/brand";
import { getCurrentUser } from "@/lib/session";

export const metadata = { title: "CareerFlow: the right jobs, a tailored CV for each, applied from your own browser" };

const steps = [
  { n: "1", t: "Upload your CV once", d: "CareerFlow reads it, builds your profile and keeps only facts you confirm." },
  { n: "2", t: "Get the right jobs every morning", d: "From employers' own career sites, ranked against your experience, salary and cities." },
  { n: "3", t: "A tailored CV and cover letter for each", d: "Rewritten for the posting, checked so no number or claim is invented." },
  { n: "4", t: "Filled in your Chrome, sent by you", d: "The extension fills the form. You tick the consent boxes and press Submit." },
];

const features = [
  ["Pipeline you can see", "Every application from prepared to interview, updated from your employers' emails."],
  ["Answer once, reused everywhere", "Salary, notice period, visa and the questions forms keep asking are saved for next time."],
  ["CV review", "A review of any CV against current international hiring standards, with a rewritten version."],
  ["Private by design", "Each account sees only its own data. Sensitive fields are encrypted."],
];

export default async function Landing() {
  if (await getCurrentUser()) redirect("/home");
  return (
    <div className="min-h-screen bg-white">
      <header className="bg-night">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Logo light />
          <nav className="flex items-center gap-2">
            <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-semibold text-white/80 hover:text-white">Sign in</Link>
            <Link href="/signup" className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600">Create account</Link>
          </nav>
        </div>
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-10 lg:grid-cols-2 lg:pb-24">
          <div>
            <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-5xl">Your next role, one tailored application at a time.</h1>
            <p className="mt-5 max-w-xl text-lg text-white/75">CareerFlow finds jobs that fit you, writes a CV and cover letter for each one, and fills the employer's form in your own browser. You stay in charge of every Submit.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/signup" className="rounded-xl bg-accent px-5 py-3 font-semibold text-white hover:brightness-95">Start with your CV</Link>
              <Link href="/login" className="rounded-xl border border-white/25 px-5 py-3 font-semibold text-white hover:bg-white/10">I have an account</Link>
            </div>
          </div>
          <HeroBoard />
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="text-3xl font-extrabold tracking-tight">How it works</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s) => (
            <div key={s.n} className="rounded-2xl border border-line p-5">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 font-bold text-brand-700">{s.n}</div>
              <h3 className="mt-4 font-bold">{s.t}</h3>
              <p className="mt-1 text-sm text-muted">{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-canvas">
        <div className="mx-auto grid max-w-6xl gap-4 px-5 py-16 sm:grid-cols-2">
          {features.map(([t, d]) => (
            <div key={t} className="rounded-2xl bg-white p-6">
              <h3 className="text-lg font-bold">{t}</h3>
              <p className="mt-1 text-muted">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="mx-auto max-w-6xl px-5 py-10 text-sm text-muted">
        CareerFlow never ticks consent boxes, never passes robot checks and never presses Submit for you.
      </footer>
    </div>
  );
}

/** The hero picture: a pipeline board like the one inside the app. */
function HeroBoard() {
  const cols: Array<[string, string, string[]]> = [
    ["Ready for Chrome", "#3366ff", ["Senior Procurement Manager", "Commercial Manager"]],
    ["Submitted", "#ff6b4a", ["Procurement Manager", "Contracts Manager"]],
    ["Interview", "#12b76a", ["Senior Manager - Procurement"]],
  ];
  return (
    <div className="rounded-3xl bg-night-700 p-4 shadow-2xl ring-1 ring-white/10">
      <div className="mb-3 flex items-center justify-between px-1">
        <span className="text-sm font-semibold text-white/80">Your applications</span>
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-white/70">Example</span>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {cols.map(([name, color, cards]) => (
          <div key={name} className="rounded-2xl bg-night-500/40 p-2">
            <div className="mb-2 flex items-center gap-1.5 px-1 text-xs font-semibold text-white/80">
              <span className="h-2 w-2 rounded-full" style={{ background: color }} />
              {name}
            </div>
            {cards.map((c) => (
              <div key={c} className="mb-2 rounded-xl bg-white p-2.5 text-[12px] font-semibold leading-snug text-ink">
                {c}
                <div className="mt-1.5 h-1.5 w-2/3 rounded-full bg-slate-200" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
