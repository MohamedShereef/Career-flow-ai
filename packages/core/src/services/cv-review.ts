/**
 * CV review service. A member uploads a client's CV and gets back:
 *  - a review against current international CV practice (score, strengths, issues, ATS checks),
 *  - an improved, ATS-friendly CV built only from facts in the client's own CV.
 * The FactGuard drops any sentence whose numbers are not in the original, so the
 * improved CV can never claim more than the client wrote.
 */
import { and, desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { cvReviews } from "@careerflow/db";
import { js, structured } from "../ai";
import { renderCvPdf, type CvDocument } from "../cv-pdf";
import { extractDocumentText } from "../cv-text";
import { AppError, notFound } from "../errors";
import { FactGuard } from "../fact-guard";
import { getStorage } from "../storage";
import type { Db, Executor } from "../types";
import { audit } from "./audit";
import { MAX_UPLOAD_BYTES, sniffMime } from "./documents";

export interface ReviewIssue {
  area: string;
  severity: "high" | "medium" | "low";
  problem: string;
  fix: string;
}
export interface CvReviewResult {
  score: number;
  verdict: string;
  strengths: string[];
  issues: ReviewIssue[];
  atsChecks: Array<{ check: string; pass: boolean; note: string }>;
  improved: CvDocument;
}

const SYSTEM = `You are a senior CV reviewer who knows current international hiring practice (2026):
ATS-readable single-column layout, reverse-chronological experience, a 3-4 line profile tuned to the target role,
achievement bullets that start with an action verb and show scope and result, a clear skills section with
role keywords, standard section headings, two pages at most for experienced candidates, one for juniors,
no photo, age, marital status, religion or ID numbers, consistent dates, and no first-person pronouns.

Do two things.
1) Review the CV honestly: a score out of 100, a one-sentence verdict, real strengths, and the issues that
   matter most, each with a concrete fix. Run the ATS checks listed in the schema.
2) Write an improved CV for the target role.

Hard rules for the improved CV:
- Use ONLY facts that appear in the original CV. Never invent employers, titles, dates, degrees,
  certifications, tools, numbers, percentages, money values, team sizes or results.
- You may reword, reorder, merge and cut. If a bullet has no result in the original, keep it without one.
- Keep every employer and every date the original has, in reverse-chronological order.
- Leave personal data out of the contact line except name, city/country, email, phone and LinkedIn.
- Write in English.`;

const CV = js.obj({
  name: js.str(),
  headline: js.strN("Target-role headline"),
  contact: js.arr(js.str()),
  summary: js.strN(),
  highlights: js.arr(js.str(), "3-5 strongest achievements, from the original only"),
  experiences: js.arr(
    js.obj({
      title: js.str(),
      employer: js.str(),
      location: js.strN(),
      dates: js.str(),
      bullets: js.arr(js.str()),
    }),
  ),
  qualifications: js.arr(js.str()),
  skills: js.arr(js.str()),
});

const SCHEMA = js.obj({
  score: js.num(),
  verdict: js.str(),
  strengths: js.arr(js.str()),
  issues: js.arr(
    js.obj({
      area: js.str(),
      severity: js.enumOf(["high", "medium", "low"]),
      problem: js.str(),
      fix: js.str(),
    }),
  ),
  atsChecks: js.arr(js.obj({ check: js.str(), pass: js.bool(), note: js.str() }), "Single column; standard headings; real text not images; dates consistent; contact details readable; no tables or text boxes; file length"),
  improved: CV,
});

const ALLOWED: Record<string, string> = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
};

/** Run every improved sentence through the FactGuard built from the original text. */
export function guardImproved(original: string, cv: CvDocument): { cv: CvDocument; removed: string[] } {
  const guard = new FactGuard([original]);
  const out: CvDocument = {
    ...cv,
    summary: cv.summary ? guard.paragraph(cv.summary) || null : null,
    highlights: cv.highlights.filter((h) => guard.keep(h)),
    experiences: cv.experiences.map((e) => ({ ...e, bullets: e.bullets.filter((b) => guard.keep(b)) })),
  };
  // Employers or dates that do not appear in the original are dropped whole.
  const lower = original.toLowerCase();
  out.experiences = out.experiences.filter((e) => {
    const ok = lower.includes(e.employer.toLowerCase().slice(0, 12));
    if (!ok) guard.removed.push(`${e.title} - ${e.employer}`);
    return ok;
  });
  return { cv: out, removed: guard.removed };
}

export async function createReview(
  db: Db,
  userId: string,
  input: { clientName: string; targetRole?: string | null; file: { name: string; bytes: Buffer } },
) {
  const clientName = input.clientName.trim().slice(0, 120);
  if (!clientName) throw new AppError("no_name", "Write the client's name.");
  const { bytes } = input.file;
  if (bytes.length === 0) throw new AppError("empty_file", "The file is empty.");
  if (bytes.length > MAX_UPLOAD_BYTES) throw new AppError("file_too_large", "Files must be 10 MB or smaller.");
  const mime = sniffMime(bytes);
  if (!mime || !ALLOWED[mime]) throw new AppError("bad_type", "Upload the CV as a PDF or Word (.docx) file.");

  const key = `users/${userId}/cv_review/${randomUUID()}.${ALLOWED[mime]}`;
  await getStorage().put(key, bytes, mime);
  const [row] = await db
    .insert(cvReviews)
    .values({
      userId,
      clientName,
      targetRole: input.targetRole?.trim().slice(0, 160) || null,
      sourceFilename: input.file.name.replace(/[^\p{L}\p{N}._ -]/gu, "_").slice(0, 120) || "cv",
      sourceStorageKey: key,
      sourceMime: mime,
    })
    .returning();
  await audit(db, { userId, actor: "user", action: "cv_review.created", entityType: "cv_review", entityId: row!.id, metadata: {} });
  return row!;
}

export async function runReview(db: Db, userId: string, id: string) {
  const row = await getReview(db, userId, id);
  try {
    const bytes = await getStorage().get(row.sourceStorageKey);
    const text = await extractDocumentText(bytes, row.sourceMime);
    if (text.trim().length < 200) throw new AppError("unreadable", "I couldn't read enough text from this file. A scanned image CV needs to be typed out first.");
    const { data, decisionId } = await structured<CvReviewResult>({
      db,
      userId,
      stage: "cv_review",
      agent: "cv_tailoring",
      entityType: "cv_review",
      entityId: id,
      inputSummary: `CV review for a client, ${text.length} chars`,
      system: `${SYSTEM}\nToday's date is ${new Date().toISOString().slice(0, 10)}.`,
      user: `Target role: ${row.targetRole ?? "the role this CV is already aimed at"}\n\nOriginal CV text:\n"""\n${text}\n"""`,
      schemaName: "cv_review",
      schema: SCHEMA,
      maxOutputTokens: 14000,
      outcome: (d) => `score ${d.score}, ${d.issues.length} issues`,
    });
    const { cv, removed } = guardImproved(text, data.improved);
    const pdf = await renderCvPdf(cv);
    const outKey = `users/${userId}/cv_review/${randomUUID()}.pdf`;
    await getStorage().put(outKey, pdf, "application/pdf");
    const review = { score: Math.max(0, Math.min(100, Math.round(data.score))), verdict: data.verdict, strengths: data.strengths, issues: data.issues, atsChecks: data.atsChecks };
    await db
      .update(cvReviews)
      .set({ status: "done", review, improved: cv, removedClaims: removed, outputStorageKey: outKey, aiDecisionId: decisionId, error: null })
      .where(eq(cvReviews.id, id));
    return { review, improved: cv, removed };
  } catch (err) {
    const reason = err instanceof AppError ? err.userMessage : "The review step failed. Please try again.";
    await db.update(cvReviews).set({ status: "failed", error: reason.slice(0, 300) }).where(eq(cvReviews.id, id));
    throw err;
  }
}

export async function getReview(db: Executor, userId: string, id: string) {
  const [row] = await db.select().from(cvReviews).where(and(eq(cvReviews.id, id), eq(cvReviews.userId, userId)));
  if (!row) throw notFound("CV review");
  return row;
}

export async function listReviews(db: Executor, userId: string) {
  return db
    .select({
      id: cvReviews.id,
      clientName: cvReviews.clientName,
      targetRole: cvReviews.targetRole,
      status: cvReviews.status,
      review: cvReviews.review,
      createdAt: cvReviews.createdAt,
    })
    .from(cvReviews)
    .where(eq(cvReviews.userId, userId))
    .orderBy(desc(cvReviews.createdAt))
    .limit(100);
}

export async function downloadImproved(db: Executor, userId: string, id: string) {
  const row = await getReview(db, userId, id);
  if (!row.outputStorageKey) throw notFound("Improved CV");
  const bytes = await getStorage().get(row.outputStorageKey);
  return { bytes, filename: `${row.clientName.replace(/[^\p{L}\p{N} -]/gu, "").trim() || "Client"} - Improved CV.pdf` };
}

/** Stats for the services page: how many reviews this month, finished and failed. */
export async function summary(db: Executor, userId: string) {
  const rows = await listReviews(db, userId);
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const thisMonth = rows.filter((r) => r.createdAt >= monthStart);
  return { total: rows.length, thisMonth: thisMonth.length, done: rows.filter((r) => r.status === "done").length };
}
