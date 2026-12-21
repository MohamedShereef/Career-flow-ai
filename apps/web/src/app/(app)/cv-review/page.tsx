import Link from "next/link";
import { ai, cvReview } from "@careerflow/core";
import { createCvReviewAction } from "@/actions/cv-review";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Badge, Card, EmptyState, Field, PageHeader, Stat, fmtDate } from "@/components/ui";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";

export const metadata = { title: "CV review service" };

type Review = { score: number; verdict: string } | null;

export default async function CvReviewPage() {
  const user = await requireUser();
  const [rows, stats] = await Promise.all([cvReview.listReviews(db(), user.id), cvReview.summary(db(), user.id)]);
  const aiReady = ai.aiConfigured();
  return (
    <>
      <PageHeader
        title="CV review service"
        subtitle="Review a client's CV against current international practice and hand them an improved, ATS-friendly version built only from what their CV says."
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Reviews this month" value={stats.thisMonth} />
        <Stat label="Finished reviews" value={stats.done} tone="good" />
        <Stat label="All clients" value={stats.total} />
      </div>
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          {rows.length === 0 ? (
            <EmptyState title="No reviews yet">Upload a client's CV to get a score, the issues that matter most with a fix for each, and an improved CV you can send them.</EmptyState>
          ) : (
            <div className="card divide-y divide-line">
              {rows.map((r) => {
                const rv = r.review as Review;
                return (
                  <Link key={r.id} href={`/cv-review/${r.id}`} className="flex items-center justify-between gap-3 p-4 hover:bg-canvas">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-ink">{r.clientName}</div>
                      <div className="truncate text-xs text-muted">{r.targetRole ?? "Target role not set"} · {fmtDate(r.createdAt)}</div>
                    </div>
                    {r.status === "done" && rv ? (
                      <span className={`rounded-full px-3 py-1 text-sm font-bold ${rv.score >= 75 ? "bg-good-50 text-good" : rv.score >= 55 ? "bg-attention-50 text-attention" : "bg-bad-50 text-bad"}`}>{rv.score}/100</span>
                    ) : r.status === "failed" ? (
                      <Badge tone="bad">Didn't finish</Badge>
                    ) : (
                      <Badge tone="neutral">Waiting</Badge>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
        <div className="space-y-4 lg:col-span-2">
          {!aiReady && (
            <p className="rounded-xl border border-attention/30 bg-attention-50 p-3 text-sm text-attention">The review needs the AI engine. Add the OpenAI key on the server to turn it on.</p>
          )}
          <Card title="New review" description="PDF or Word (.docx), up to 10 MB. The client's file stays private to your account and is never mixed with your own documents.">
            <ActionForm action={createCvReviewAction} className="space-y-3" resetOnSuccess>
              <Field label="Client name" name="clientName" required placeholder="Omar Hassan" />
              <Field label="Target role (optional)" name="targetRole" placeholder="Senior Site Engineer" hint="The improved CV is aimed at this role." />
              <input type="file" name="file" required accept=".pdf,.docx" className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-brand-700" />
              <SubmitButton pendingText="Reviewing the CV… (about a minute)">Review CV</SubmitButton>
            </ActionForm>
          </Card>
          <div className="rounded-2xl border border-line bg-white p-4 text-sm text-muted">
            <div className="mb-1 font-semibold text-ink">What the client gets</div>
            <ul className="list-disc space-y-1 pl-5">
              <li>A score out of 100 and a one-line verdict.</li>
              <li>The issues that matter most, each with a fix.</li>
              <li>ATS checks: layout, headings, dates, contact details.</li>
              <li>An improved PDF CV. Nothing is added that their CV doesn't say.</li>
            </ul>
            <p className="mt-3 text-xs">Taking payment from clients comes in a later phase. For now, you send the result yourself.</p>
          </div>
        </div>
      </div>
    </>
  );
}
