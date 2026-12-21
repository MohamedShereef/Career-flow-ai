import Link from "next/link";
import { ai, documents, extension, profile } from "@careerflow/core";
import { uploadDocumentAction } from "@/actions/profile";
import { ActionForm, SubmitButton } from "@/components/forms";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Welcome" };

export default async function Welcome() {
  const user = await requireUser();
  const [cvs, done, tokens] = await Promise.all([
    documents.listDocuments(db(), user.id, ["cv_original"]),
    profile.profileCompleteness(db(), user.id),
    extension.listTokens(db(), user.id),
  ]);
  const hasCv = cvs.length > 0;
  const steps = [
    { title: "Upload your CV", done: hasCv, body: "PDF or Word. CareerFlow reads it and builds your profile from it. Your original file is never changed." },
    { title: "Check what CareerFlow read", done: done.percent >= 80, body: "Confirm your roles, dates and achievements. Numbers are only used after you confirm them.", href: "/profile", cta: "Review my profile" },
    { title: "Set the jobs you want", done: false, body: "Titles, cities, minimum salary and how many jobs a day.", href: "/profile?tab=preferences", cta: "Set preferences" },
    { title: "Link the Chrome extension", done: tokens.length > 0, body: "It fills employers' forms in your own browser. You tick the consent boxes and press Submit.", href: "/settings?tab=extension", cta: "Link it" },
  ];
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-extrabold tracking-tight">Welcome to CareerFlow</h1>
      <p className="mt-2 text-muted">Four steps, about five minutes. Everything stays private to your account.</p>
      <ol className="mt-8 space-y-4">
        {steps.map((s, i) => (
          <li key={s.title} className={`card p-5 ${i === 0 && !hasCv ? "ring-2 ring-brand-500" : ""}`}>
            <div className="flex items-start gap-4">
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-bold ${s.done ? "bg-good text-white" : "bg-brand-50 text-brand-700"}`}>{s.done ? "✓" : i + 1}</span>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold">{s.title}</h2>
                <p className="mt-0.5 text-sm text-muted">{s.body}</p>
                {i === 0 ? (
                  <ActionForm action={uploadDocumentAction} className="mt-4 flex flex-wrap items-center gap-3">
                    <input type="hidden" name="kind" value="cv_original" />
                    <input type="file" name="file" required accept=".pdf,.docx" className="block min-w-0 flex-1 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-brand-700" />
                    <SubmitButton className="btn-primary" pendingText="Reading your CV… (about a minute)">{hasCv ? "Upload a newer CV" : "Upload and read my CV"}</SubmitButton>
                  </ActionForm>
                ) : (
                  <Link href={s.href!} className="btn-secondary mt-4">{s.cta}</Link>
                )}
                {i === 0 && !ai.aiConfigured() && <p className="mt-3 text-sm text-attention">Reading the CV automatically needs the AI engine. Until it's connected the file is saved and you fill the profile by hand.</p>}
              </div>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-8 text-right"><Link href="/home" className="font-semibold text-brand-600 hover:underline">Go to my dashboard →</Link></div>
    </div>
  );
}
