import Link from "next/link";
import { ai, applications, dashboard, matching, tailor } from "@careerflow/core";
import { tailorAction } from "@/actions/cv";
import { reindexAction, runDiscoveryAction } from "@/actions/jobs";
import { ActionForm, SubmitButton } from "@/components/forms";
import { NotInterested } from "@/components/not-interested";
import { LinkBadge, employerSiteChecked } from "@/components/link-badge";
import { Badge, Card, EmptyState, Field, PageHeader, TextArea, fmtDate } from "@/components/ui";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Jobs" };

const TABS = [
  ["recommended", "Recommended"],
  ["needs_review", "Needs your review"],
  ["rejected", "Rejected"],
  ["tailor", "Tailor for any job"],
] as const;

const scoreTone = (s: number) => (s >= 75 ? "good" : s >= 50 ? "brand" : "neutral");

const SORTS = [
  ["score", "Best fit first"],
  ["newest", "Newest first"],
  ["company", "Company A-Z"],
] as const;

export default async function Jobs({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string; sort?: string; hideApplied?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const tab = (TABS.some(([k]) => k === sp.tab) ? sp.tab : "recommended") as (typeof TABS)[number][0];
  const [counts, aiReady, scoring] = await Promise.all([matching.matchCounts(db(), user.id), Promise.resolve(ai.aiConfigured()), matching.matchingInProgress(db(), user.id)]);
  const q = (sp.q ?? "").trim().toLowerCase().slice(0, 80);
  const sort = (SORTS.some(([k]) => k === sp.sort) ? sp.sort : "score") as (typeof SORTS)[number][0];
  const hideApplied = sp.hideApplied === "1";
  const [allRows, apps] = await Promise.all([tab === "tailor" ? Promise.resolve([]) : matching.listMatches(db(), user.id, tab), applications.listForUser(db(), user.id)]);
  const stageByJob = new Map(apps.map((r) => [r.a.jobId, dashboard.STAGES.find((st) => st.key === dashboard.stageOf(r.a.status))]));
  const rows = allRows
    .filter(({ j }) => !q || [j.title, j.companyName, j.location ?? ""].some((v) => v.toLowerCase().includes(q)))
    .filter(({ j }) => !hideApplied || !stageByJob.has(j.id))
    .sort((a, b) =>
      sort === "newest"
        ? new Date(b.j.firstSeenAt).getTime() - new Date(a.j.firstSeenAt).getTime()
        : sort === "company"
          ? a.j.companyName.localeCompare(b.j.companyName)
          : b.e.score - a.e.score,
    );
  const tailored = tab === "tailor" ? await tailor.listTailorings(db(), user.id) : [];

  return (
    <>
      <PageHeader
        title="Jobs"
        subtitle="Found on employers' official job boards, vetted, and scored against your profile. New searches run automatically every 6 hours."
        actions={
          <div className="flex flex-wrap gap-2">
            <ActionForm action={runDiscoveryAction}><SubmitButton className="btn-primary" pendingText="Starting…">Find new jobs now</SubmitButton></ActionForm>
            <ActionForm action={reindexAction}><SubmitButton className="btn-secondary" pendingText="Starting…">Re-evaluate all</SubmitButton></ActionForm>
          </div>
        }
      />
      {aiReady && scoring && <p className="mb-4 rounded-lg bg-brand-50 p-3 text-sm text-brand-700">Scoring jobs against your profile now — results appear one by one. Refresh in a minute or two.</p>}
      {!aiReady && <p className="mb-4 rounded-lg bg-attention-50 p-3 text-sm text-attention">The AI engine isn't connected, so jobs are collected but not scored yet.</p>}
      <div className="mb-6 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map(([k, label]) => (
          <Link key={k} href={`/jobs?tab=${k}`} className={`-mb-px flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium ${tab === k ? "border-brand-600 text-brand-700" : "border-transparent text-muted hover:text-ink"}`}>
            {label}
            {k !== "tailor" && <span className="rounded-full bg-slate-100 px-1.5 text-xs text-slate-600">{counts[k as keyof typeof counts]}</span>}
          </Link>
        ))}
      </div>

      {tab !== "tailor" && (
        <form className="card mb-4 flex flex-wrap items-end gap-3 p-3" action="/jobs">
          <input type="hidden" name="tab" value={tab} />
          <label className="min-w-48 flex-1 text-sm">
            <span className="mb-1 block text-xs font-semibold text-muted">Search</span>
            <input name="q" defaultValue={sp.q ?? ""} placeholder="Title, company or city" className="input w-full" />
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-xs font-semibold text-muted">Sort</span>
            <select name="sort" defaultValue={sort} className="input">{SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </label>
          <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" name="hideApplied" value="1" defaultChecked={hideApplied} className="accent-brand-600" /> Hide jobs I already applied to</label>
          <button className="btn-secondary">Apply filters</button>
          {(q || hideApplied || sort !== "score") && <Link href={`/jobs?tab=${tab}`} className="btn-ghost text-sm">Clear</Link>}
        </form>
      )}

      {tab === "tailor" ? (
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <Card title="Tailor my CV for a job" description="For jobs you found yourself (LinkedIn, referrals). Paste the description; you get an ATS-friendly CV and cover letter from your verified profile.">
              {!aiReady ? (
                <p className="text-sm text-attention">Needs the AI engine.</p>
              ) : (
                <ActionForm action={tailorAction} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Job title" name="jobTitle" required />
                    <Field label="Company" name="companyName" required />
                  </div>
                  <TextArea label="Job description" name="jobDescription" required rows={10} />
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="includeCoverLetter" defaultChecked className="accent-brand-600" /> Also write a cover letter</label>
                  <SubmitButton pendingText="Tailoring… (about a minute)">Create tailored CV</SubmitButton>
                </ActionForm>
              )}
            </Card>
          </div>
          <div className="lg:col-span-2">
            <Card title="Tailored CVs">
              {tailored.length === 0 ? <p className="text-sm text-muted">None yet.</p> : (
                <ul className="divide-y divide-line">
                  {tailored.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-2 py-2">
                      <Link href={`/jobs/tailored/${t.id}`} className="min-w-0">
                        <div className="truncate text-sm font-medium text-brand-700 hover:underline">{t.jobTitle}</div>
                        <div className="truncate text-xs text-muted">{t.companyName} · {fmtDate(t.createdAt)}</div>
                      </Link>
                      {t.approvedAt ? <Badge tone="good">Approved</Badge> : <Badge>Draft</Badge>}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      ) : rows.length === 0 ? (
        <EmptyState title={q || hideApplied ? "No jobs match these filters" : tab === "recommended" ? "No recommended jobs yet" : "Nothing here"}>
          {q || hideApplied ? null : tab === "recommended" ? (
            <>Press “Find new jobs now”, or wait for the next automatic search. Make sure your target titles are set in <Link href="/profile?tab=preferences" className="text-brand-600 underline">Job preferences</Link>. You can add more employers' job boards in <Link href="/settings?tab=sources" className="text-brand-600 underline">Settings → Job sources</Link>.</>
          ) : null}
        </EmptyState>
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-muted">{rows.length} of {allRows.length} jobs</p>
          {rows.map(({ e, j }) => (
            <div key={j.id} className="card p-4 transition hover:border-slate-300">
            <Link href={`/jobs/${j.id}`} className="block">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-semibold">{j.title}</div>
                  <div className="text-sm text-muted">{j.companyName}{j.location ? ` · ${j.location}` : ""}</div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <Badge tone={e.decision === "rejected" ? "neutral" : scoreTone(e.score)}>{e.method === "rule" ? "Rule" : `${e.score}% fit`}</Badge>
                  {stageByJob.get(j.id) && <span className="rounded-full px-2 py-0.5 text-xs font-medium text-white" style={{ background: stageByJob.get(j.id)!.color }}>{stageByJob.get(j.id)!.label}</span>}
                </div>
              </div>
              <p className="mt-2 line-clamp-2 text-sm text-slate-700">{e.summary}</p>
              {e.rejectionReasons.length > 0 && <p className="mt-1 text-xs text-bad">{e.rejectionReasons.join(" · ")}</p>}
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted"><LinkBadge url={j.applyUrl} company={j.companyName} raw={j.raw} checked={employerSiteChecked(j.raw)} /><span>First seen {fmtDate(j.firstSeenAt)}{j.postedAt ? ` · posted ${fmtDate(j.postedAt)}` : ""}</span></div>
            </Link>
            {e.decision !== "rejected" && <div className="mt-2"><NotInterested jobId={j.id} compact /></div>}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
