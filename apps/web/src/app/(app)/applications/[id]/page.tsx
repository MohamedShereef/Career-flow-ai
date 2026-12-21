import Link from "next/link";
import { notFound } from "next/navigation";
import { AppError, autoapply } from "@careerflow/core";
import { approveApplicationAction, cancelApplicationAction, resolveUncertainAction, retryApplicationAction, saveLoginAction, useApplyLinkAction } from "@/actions/applications";
import { ActionForm, SubmitButton } from "@/components/forms";
import { ApplicationControls } from "@/components/application-controls";
import { CopyText } from "@/components/copy-text";
import { Badge, Card, Field, PageHeader, fmtDate } from "@/components/ui";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Application" };
export const dynamic = "force-dynamic";

const STATUS: Record<string, [string, "neutral" | "brand" | "good" | "attention" | "bad"]> = {
  prepared: ["Prepared", "brand"],
  processing: ["Working on it", "brand"],
  awaiting_approval: ["Waiting for your approval", "attention"],
  needs_user_action: ["Needs you", "attention"],
  submitted_unverified: ["Submitted", "good"],
  confirmed_by_email: ["Confirmed by email", "good"],
  interview: ["Interview", "good"],
  rejected: ["Rejected", "bad"],
  withdrawn: ["Cancelled", "neutral"],
  failed: ["Failed", "bad"],
  closed: ["Closed", "neutral"],
};

const SOURCE: Record<string, [string, "neutral" | "brand" | "good" | "attention"]> = {
  profile: ["From your profile", "neutral"],
  saved_answer: ["Your saved answer", "good"],
  document: ["Your approved CV", "good"],
  ai: ["Written by AI — check it", "attention"],
};

function show(v: autoapply.AnswerValue) {
  if (v.kind === "file") return v.doc === "cv" ? "Tailored CV (PDF)" : v.doc === "certificates" ? "Your certificates (from Profile → Documents)" : "Cover letter (PDF)";
  if (v.kind === "bool") return v.value ? "Yes (ticked)" : "No";
  if (v.kind === "multi") return v.values.join(", ");
  return v.value;
}

export default async function ApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  let d;
  try {
    d = await autoapply.getDetail(db(), user.id, id);
  } catch (e) {
    if (e instanceof AppError && e.status === 404) notFound();
    throw e;
  }
  const { app, job, preview } = d;
  const [label, tone] = STATUS[app.status] ?? [app.status, "neutral"];
  const working = app.status === "processing";
  const uncertain = app.checkpoint === "uncertain";
  const canRetry = app.status === "needs_user_action" && !uncertain && d.questions.length === 0;
  const applyUrl = autoapply.applyUrlFor(app, job);
  let applyHost = "";
  try { applyHost = new URL(applyUrl).hostname.replace(/^www\./, ""); } catch {}
  const onBoard = autoapply.isJobBoardUrl(applyUrl);
  const loginHost = (app.checkpointData as { loginHost?: string } | null)?.loginHost;
  const needsLogin = canRetry && !!loginHost && ["blocked_login_required", "blocked_login_failed"].includes(app.checkpoint ?? "");

  return (
    <>
      {working && <meta httpEquiv="refresh" content="20" />}
      <PageHeader
        title={`${job.title} · ${job.companyName}`}
        subtitle={<>Started {fmtDate(app.createdAt)} · <a className="text-brand-600 hover:underline" href={applyUrl} target="_blank" rel="noopener">{onBoard ? `Posting on ${applyHost}` : "Employer's page"} ↗</a></>}
        actions={<div className="flex flex-wrap items-center gap-3"><ApplicationControls app={app} from="detail" /><Link href="/applications" className="btn-secondary">All applications</Link></div>}
      />
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Badge tone={tone}>{label}</Badge>
        {app.statusReason && <span className="text-sm text-slate-700">{app.statusReason}</span>}
        {working && <span className="text-xs text-muted">This page refreshes by itself.</span>}
      </div>

      {d.questions.length > 0 && (
        <div className="mb-6 rounded-xl border border-attention/30 bg-attention-50 p-4 text-sm">
          <strong>{d.questions.length} question{d.questions.length > 1 ? "s" : ""} for you:</strong>
          <ul className="mt-1 list-disc pl-5">{d.questions.map((q) => <li key={q.id}>{q.questionText}</li>)}</ul>
          <Link href="/questions" className="mt-2 inline-block font-medium text-brand-700 hover:underline">Answer them → the application continues by itself</Link>
        </div>
      )}

      {app.status === "needs_user_action" && ["finish_in_browser", "uncertain", "blocked_captcha", "blocked_fill_failed", "blocked_job_board"].includes(app.checkpoint ?? "") && (
        <div className="mb-6">
          <Card title="Finish it in your Chrome" description="CareerFlow fills the employer's form in your own browser from your profile, saved answers and the approved CV and cover letter. Consent boxes, any “Verify you are human” check and Submit stay yours. The application is then marked as sent here.">
            <ol className="list-decimal space-y-1 pl-5 text-sm">
              <li>Open <a className="text-brand-700 underline" href={applyUrl} target="_blank" rel="noopener">the employer's application form</a> in Chrome.</li>
              <li>Click the CareerFlow extension → <b>Fill this application</b>. Fields it couldn't fill are listed with a Copy button.</li>
              <li>Tick the robot check if shown and press the site's Submit button.</li>
            </ol>
            <p className="mt-2 text-xs text-muted">No extension yet? <Link className="text-brand-700 underline" href="/settings?tab=extension">Settings → Chrome extension</Link> (2 minutes, once).</p>
          </Card>
        </div>
      )}

      {uncertain && (
        <Card title="Did it go through?" description="We pressed Submit but the page didn't clearly confirm it. Check your email for a receipt from the employer.">
          <div className="flex flex-wrap gap-3">
            <ActionForm action={resolveUncertainAction}><input type="hidden" name="applicationId" value={app.id} /><input type="hidden" name="wentThrough" value="1" /><SubmitButton>Yes, I got a confirmation</SubmitButton></ActionForm>
            <ActionForm action={resolveUncertainAction}><input type="hidden" name="applicationId" value={app.id} /><input type="hidden" name="wentThrough" value="0" /><SubmitButton className="btn-secondary">No, it wasn't sent</SubmitButton></ActionForm>
          </div>
        </Card>
      )}

      {app.status === "awaiting_approval" && preview && (
        <div className="mb-6 rounded-xl border border-brand-100 bg-brand-50 p-4">
          <p className="text-sm text-brand-700">
            Check the answers and the filled form below. When you approve, CareerFlow re-opens the employer's page, fills exactly these answers, and presses Submit once.
            If anything on their form changed, it stops and asks you again.
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <ActionForm action={approveApplicationAction}><input type="hidden" name="previewId" value={preview.id} /><SubmitButton pendingText="Approving…">Approve & submit</SubmitButton></ActionForm>
            <ActionForm action={cancelApplicationAction}><input type="hidden" name="applicationId" value={app.id} /><SubmitButton className="btn-secondary" pendingText="Cancelling…">Don't apply</SubmitButton></ActionForm>
          </div>
        </div>
      )}

      {needsLogin && (
        <div className="mb-6">
          <Card
            title={app.checkpoint === "blocked_login_failed" ? `Update your login for ${loginHost}` : `Save your login for ${loginHost}`}
            description={`1) Open ${loginHost} and create your candidate account there (once). 2) Enter the same email and password here. CareerFlow uses it only on ${loginHost}, signs in, fills the form, and still asks you before Submit.`}
          >
            <ActionForm action={saveLoginAction} className="grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="applicationId" value={app.id} />
              <input type="hidden" name="url" value={`https://${loginHost}`} />
              <input type="hidden" name="label" value={job.companyName} />
              <Field label="Email or username" name="username" autoComplete="off" required />
              <Field label="Password" name="password" type="password" autoComplete="new-password" required />
              <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
                <SubmitButton pendingText="Saving…">Save login & continue</SubmitButton>
                <a className="text-sm text-brand-600 hover:underline" href={applyUrl} target="_blank" rel="noopener">Open {loginHost} to create the account ↗</a>
              </div>
            </ActionForm>
          </Card>
        </div>
      )}

      {canRetry && !needsLogin && (
        <div className="mb-6">
          <Card title="Have the employer's own application link?" description={`Search “${job.title} ${job.companyName} careers”, open the job on ${job.companyName}'s own site, and paste the link of the page with the Apply form. CareerFlow continues from there.`}>
            <ActionForm action={useApplyLinkAction} className="flex flex-wrap items-end gap-3">
              <input type="hidden" name="applicationId" value={app.id} />
              <div className="min-w-72 flex-1"><Field label="Employer's application link" name="applyUrl" type="url" placeholder="https://careers.company.com/…" required /></div>
              <SubmitButton pendingText="Starting…">Use this link</SubmitButton>
            </ActionForm>
          </Card>
        </div>
      )}

      {canRetry && (
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <a className="btn-primary" href={applyUrl} target="_blank" rel="noopener">Open {onBoard ? applyHost : "the employer's page"} ↗</a>
          {app.tailoredCvDocumentId && <a className="btn-secondary" href={`/api/documents/${app.tailoredCvDocumentId}`} target="_blank">Download the CV</a>}
          {autoapply.applyMode() === "server" && <ActionForm action={retryApplicationAction}><input type="hidden" name="applicationId" value={app.id} /><SubmitButton className="btn-secondary" pendingText="Starting…">Try automatic again</SubmitButton></ActionForm>}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          {preview && (
            <Card title={`What will be sent (version ${preview.version})`} description={preview.data.skippedOptional ? `${preview.data.skippedOptional} optional field(s) left empty.` : undefined}>
              <table className="w-full text-sm">
                <tbody className="divide-y divide-line">
                  {preview.data.answers.map((a) => {
                    const [s, t] = SOURCE[a.source] ?? [a.source, "neutral"];
                    return (
                      <tr key={a.key} className="align-top">
                        <td className="w-2/5 py-2 pr-3 text-muted">{a.label}</td>
                        <td className="py-2">
                          <div className="whitespace-pre-line">{show(a.value)}</div>
                          <Badge tone={t}>{s}</Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>
          )}
          {preview?.screenshotDocumentId && (
            <Card title="The employer's form, filled (before submit)">
              <a href={`/api/documents/${preview.screenshotDocumentId}`} target="_blank">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/documents/${preview.screenshotDocumentId}`} alt="Filled application form" className="w-full rounded-lg border border-line" />
              </a>
            </Card>
          )}
        </div>
        <div className="space-y-6 lg:col-span-2">
          {d.evidence.length > 0 && (
            <Card title="Evidence">
              <ul className="space-y-2 text-sm">
                {d.evidence.map((e) => (
                  <li key={e.id}>
                    <Badge tone={e.level === "email" ? "good" : "brand"}>{e.level === "email" ? "Email" : "Website"}</Badge> {e.summary}
                    {e.documentId && <> · <a className="text-brand-600 hover:underline" href={`/api/documents/${e.documentId}`} target="_blank">screenshot</a></>}
                    <div className="text-xs text-muted">{fmtDate(e.capturedAt)}</div>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {d.technical && app.status !== "submitted_unverified" && (
            <Card title="Technical details" description="If CareerFlow got stuck, copy this and send it for a fix. It shows how each stuck field looks on the employer's page — no passwords.">
              <CopyText text={d.technical} />
            </Card>
          )}
          <Card title="History">
            <ol className="space-y-3 text-sm">
              {d.events.map((e) => (
                <li key={e.id} className="border-l-2 border-line pl-3">
                  <div className={e.kind === "error" ? "text-bad" : ""}>{e.message}</div>
                  {(e.details as { screenshotDocumentId?: string } | null)?.screenshotDocumentId && (
                    <a className="text-xs text-brand-600 hover:underline" href={`/api/documents/${(e.details as { screenshotDocumentId: string }).screenshotDocumentId}`} target="_blank">See the form where it stopped</a>
                  )}
                  <div className="text-xs text-muted">{fmtDate(e.createdAt)}</div>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </>
  );
}
