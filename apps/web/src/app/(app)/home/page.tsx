import Link from "next/link";
import { ai, answers, applications as apps, dashboard, documents, extension, matching } from "@careerflow/core";
import { runDiscoveryAction } from "@/actions/jobs";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Badge, Card, EmptyState } from "@/components/ui";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const user = await requireUser();
  const [pipe, rows, questions, matches, cvs, tokens] = await Promise.all([
    dashboard.pipeline(db(), user.id),
    apps.listForUser(db(), user.id),
    answers.listPendingQuestions(db(), user.id),
    matching.listMatches(db(), user.id, "recommended"),
    documents.listDocuments(db(), user.id, ["cv_original"]),
    extension.listTokens(db(), user.id),
  ]);
  const firstName = (user.displayName ?? "").split(" ")[0];
  const ready = rows.filter((r) => dashboard.stageOf(r.a.status) === "ready").slice(0, 5);
  const setup = [
    { done: cvs.length > 0, label: "Upload your CV", href: "/welcome" },
    { done: tokens.length > 0, label: "Link the Chrome extension", href: "/settings?tab=extension" },
    { done: ai.aiConfigured(), label: "AI engine connected (tailored CVs, job scoring)", href: "/settings?tab=diagnostics" },
  ];
  const today = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Riyadh" }).format(new Date());

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-muted">{today}</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{firstName ? `Hello, ${firstName}` : "Hello"}</h1>
        </div>
        <ActionForm action={runDiscoveryAction}><SubmitButton className="btn-primary" pendingText="Starting…">Find new jobs now</SubmitButton></ActionForm>
      </div>

      {setup.some((s) => !s.done) && (
        <section className="mb-6 rounded-2xl bg-night p-5 text-white">
          <h2 className="font-bold">Finish setting up</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {setup.map((s) => (
              <Link key={s.label} href={s.href} className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ${s.done ? "bg-white/5 text-white/50 line-through" : "bg-white/10 hover:bg-white/15"}`}>
                <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs ${s.done ? "bg-good text-white" : "border border-white/40"}`}>{s.done ? "✓" : ""}</span>
                {s.label}
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Ready for your Chrome" value={pipe.counts.ready} accent href="/applications" />
        <Kpi label="Applications sent" value={pipe.sent} href="/applications" />
        <Kpi label="Interviews" value={pipe.counts.interview} href="/applications" />
        <Kpi label="Employers who replied" value={pipe.responseRate === null ? "—" : `${pipe.responseRate}%`} href="/applications" />
      </div>

      <Card className="mt-6" title="Your pipeline" actions={<Link href="/applications" className="text-sm font-semibold text-brand-600 hover:underline">Open board</Link>}>
        {pipe.total ? (
          <>
            <div className="flex h-4 overflow-hidden rounded-full bg-slate-100">
              {dashboard.STAGES.map((s) => pipe.counts[s.key] > 0 && <div key={s.key} style={{ width: `${(pipe.counts[s.key] / pipe.total) * 100}%`, background: s.color }} title={`${s.label}: ${pipe.counts[s.key]}`} />)}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {dashboard.STAGES.map((s) => (
                <div key={s.key} className="text-sm">
                  <div className="flex items-center gap-1.5 text-muted"><span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />{s.label}</div>
                  <div className="mt-0.5 text-2xl font-extrabold tabular-nums">{pipe.counts[s.key]}</div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="text-sm text-muted">No applications yet. Start from a job on the Jobs page.</p>
        )}
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Do next" description="Applications waiting for you to open the employer's form in Chrome.">
          {ready.length ? (
            <ul className="divide-y divide-line">
              {ready.map((r) => (
                <li key={r.a.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Link href={`/applications/${r.a.id}`} className="block truncate font-semibold hover:text-brand-700">{r.title}</Link>
                    <div className="truncate text-sm text-muted">{r.company}</div>
                  </div>
                  <a href={r.applyUrl} target="_blank" rel="noopener" className="btn-secondary shrink-0 px-3 py-1.5 text-xs">Open form ↗</a>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Nothing waiting">New applications show up here when their CV and cover letter are ready.</EmptyState>
          )}
          {questions.length > 0 && (
            <Link href="/questions" className="mt-4 flex items-center justify-between rounded-xl bg-accent-50 px-4 py-3 text-sm font-semibold text-ink hover:brightness-95">
              {questions.length} new question{questions.length === 1 ? "" : "s"} from employers' forms
              <span className="text-accent">Answer →</span>
            </Link>
          )}
        </Card>

        <Card title="Jobs that fit you" actions={<Link href="/jobs" className="text-sm font-semibold text-brand-600 hover:underline">All jobs</Link>}>
          {matches.length ? (
            <ul className="divide-y divide-line">
              {matches.slice(0, 5).map((m) => (
                <li key={m.j.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Link href={`/jobs/${m.j.id}`} className="block truncate font-semibold hover:text-brand-700">{m.j.title}</Link>
                    <div className="truncate text-sm text-muted">{m.j.companyName}{m.j.location ? ` · ${m.j.location}` : ""}</div>
                  </div>
                  <Badge tone={m.e.score >= 75 ? "good" : "brand"}>{m.e.score}% fit</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No scored jobs yet">{ai.aiConfigured() ? "The first search runs right after setup. Press “Find new jobs now” to start it." : "Job scoring starts once the AI engine is connected."}</EmptyState>
          )}
        </Card>
      </div>
    </>
  );
}

function Kpi({ label, value, href, accent = false }: { label: string; value: React.ReactNode; href: string; accent?: boolean }) {
  return (
    <Link href={href} className={`rounded-2xl p-4 transition hover:-translate-y-0.5 ${accent ? "bg-brand-500 text-white" : "card"}`}>
      <div className={`text-sm font-semibold ${accent ? "text-white/80" : "text-muted"}`}>{label}</div>
      <div className="mt-2 text-3xl font-extrabold tabular-nums">{value}</div>
    </Link>
  );
}
