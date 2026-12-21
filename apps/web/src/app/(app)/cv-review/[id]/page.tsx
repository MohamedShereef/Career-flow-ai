import Link from "next/link";
import { notFound } from "next/navigation";
import { AppError, cvReview } from "@careerflow/core";
import { rerunCvReviewAction } from "@/actions/cv-review";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Badge, Card, PageHeader, fmtDate } from "@/components/ui";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";

export const metadata = { title: "CV review" };

type Review = {
  score: number;
  verdict: string;
  strengths: string[];
  issues: Array<{ area: string; severity: "high" | "medium" | "low"; problem: string; fix: string }>;
  atsChecks: Array<{ check: string; pass: boolean; note: string }>;
};

const SEV = { high: "bad", medium: "attention", low: "neutral" } as const;

export default async function CvReviewDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  let row;
  try {
    row = await cvReview.getReview(db(), user.id, id);
  } catch (err) {
    if (err instanceof AppError && err.status === 404) notFound();
    throw err;
  }
  const rv = row.review as Review | null;
  const removed = (row.removedClaims as string[] | null) ?? [];
  return (
    <>
      <PageHeader
        title={row.clientName}
        subtitle={<>{row.targetRole ?? "Target role not set"} · uploaded {fmtDate(row.createdAt)} · <Link href="/cv-review" className="text-brand-700 hover:underline">All reviews</Link></>}
        actions={row.status === "done" ? <a href={`/api/cv-review/${row.id}`} target="_blank" className="btn-primary">Download improved CV</a> : undefined}
      />
      {row.status !== "done" || !rv ? (
        <Card title={row.status === "failed" ? "The review didn't finish" : "Waiting for the review"} description={row.error ?? "The review runs once the AI engine is connected."}>
          <ActionForm action={rerunCvReviewAction}>
            <input type="hidden" name="id" value={row.id} />
            <SubmitButton pendingText="Reviewing… (about a minute)">Run the review again</SubmitButton>
          </ActionForm>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <div className="card flex items-center gap-5 p-5">
              <div className={`flex h-20 w-20 shrink-0 items-center justify-center rounded-full text-2xl font-extrabold ${rv.score >= 75 ? "bg-good-50 text-good" : rv.score >= 55 ? "bg-attention-50 text-attention" : "bg-bad-50 text-bad"}`}>{rv.score}</div>
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-muted">Score out of 100</div>
                <p className="mt-1 text-ink">{rv.verdict}</p>
              </div>
            </div>
            <Card title="What to fix" description="Most important first.">
              <ul className="space-y-3">
                {[...rv.issues].sort((a, b) => ["high", "medium", "low"].indexOf(a.severity) - ["high", "medium", "low"].indexOf(b.severity)).map((i, n) => (
                  <li key={n} className="rounded-xl border border-line p-3">
                    <div className="mb-1 flex items-center gap-2"><Badge tone={SEV[i.severity]}>{i.severity}</Badge><span className="text-sm font-semibold text-ink">{i.area}</span></div>
                    <p className="text-sm text-muted">{i.problem}</p>
                    <p className="mt-1 text-sm text-ink"><span className="font-semibold">Fix: </span>{i.fix}</p>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
          <div className="space-y-6">
            <Card title="Strengths">
              <ul className="list-disc space-y-1 pl-5 text-sm text-ink">{rv.strengths.map((s, n) => <li key={n}>{s}</li>)}</ul>
            </Card>
            <Card title="ATS checks">
              <ul className="space-y-2 text-sm">
                {rv.atsChecks.map((c, n) => (
                  <li key={n} className="flex gap-2"><span className={c.pass ? "text-good" : "text-bad"}>{c.pass ? "✓" : "✕"}</span><span className="text-ink">{c.check}{c.note ? <span className="block text-xs text-muted">{c.note}</span> : null}</span></li>
                ))}
              </ul>
            </Card>
            {removed.length > 0 && (
              <Card title="Left out of the improved CV" description="The AI suggested these, but the original CV doesn't support them, so they were dropped.">
                <ul className="list-disc space-y-1 pl-5 text-xs text-muted">{removed.map((s, n) => <li key={n}>{s}</li>)}</ul>
              </Card>
            )}
          </div>
        </div>
      )}
    </>
  );
}
