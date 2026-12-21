import { afterAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { applications, jobs, pendingQuestions, tasks } from "@careerflow/db";
import { renderCvPdf } from "../src/cv-pdf";
import * as documents from "../src/services/documents";
import * as extension from "../src/services/extension";
import * as profile from "../src/services/profile";
import { closeDb, makeUser, testDb } from "../../../test/helpers";

afterAll(closeDb);

const URL_ON_PAGE = "https://apply.workable.com/examplepmc/j/0000EXAMPLE/apply";

async function setup(prefix: string) {
  const db = testDb();
  const { user } = await makeUser(prefix);
  await profile.updateProfile(db, user.id, { fullName: "Sam Example", city: "Riyadh", residencyCountry: "Saudi Arabia", yearsExperience: 9 });
  const pdf = await renderCvPdf({ name: "Sam", headline: "Procurement", contact: [], summary: "Procurement engineer.", highlights: [], experiences: [], qualifications: [], skills: [] });
  const cv = await documents.uploadDocument(db, user.id, { name: "Tailored_CV.pdf", bytes: pdf }, "cv_tailored" as never);
  const [job] = await db.insert(jobs).values({ externalId: crypto.randomUUID(), dedupeKey: crypto.randomUUID(), title: "Senior Procurement Manager", companyName: "Example PMC", employerKey: "example pmc", sourceUrl: "https://apply.workable.com/examplepmc/j/0000EXAMPLE", applyUrl: "https://apply.workable.com/j/0000EXAMPLE/apply" }).returning();
  const [app] = await db.insert(applications).values({ userId: user.id, jobId: job!.id, employerKey: "example pmc", status: "needs_user_action", checkpoint: "finish_in_browser", tailoredCvDocumentId: cv.id }).returning();
  return { db, user, cv, app: app! };
}

const snapshot = {
  atsKind: "workable",
  fields: [
    { key: "text:firstname", label: "First name", type: "text", required: true },
    { key: "email:email", label: "Email", type: "email", required: true },
    { key: "file:resume", label: "Resume", type: "file", required: true },
    { key: "text:salary", label: "Current salary package (SAR)", type: "text", required: true },
    { key: "checkbox:privacy", label: "I agree to the privacy notice", type: "checkbox", required: true },
    { key: "checkbox:certify", label: "I certify that the information above is true and correct", type: "checkbox", required: true },
    { key: "bad", label: "x", type: "script" },
  ],
};

describe("browser-first applying", () => {
  it("answers a form read in the user's Chrome, files unknown questions once, and never ticks consent or declarations", async () => {
    const { db, user, cv, app } = await setup("bf");
    const r = await extension.planOnPage(db, user.id, URL_ON_PAGE, snapshot);
    expect(r).toMatchObject({ applicationId: app.id, company: "Example PMC" });
    const by = Object.fromEntries(r!.answers.map((a) => [a.key, a]));
    expect(by["text:firstname"]!.value).toBe("Sam");
    expect(by["file:resume"]!.file).toEqual([{ documentId: cv.id, filename: "Tailored_CV.pdf" }]);
    // Consent and declarations: never answered, shown as the person's own.
    expect(by["checkbox:privacy"]).toBeUndefined();
    expect(by["checkbox:certify"]).toBeUndefined();
    expect(r!.yours.map((y) => y.key).sort()).toEqual(["checkbox:certify", "checkbox:privacy"]);
    // Unknown answer: asked once in the Questions inbox, not guessed.
    expect(r!.missing.map((m) => m.key)).toEqual(["text:salary"]);
    const qs = await db.select().from(pendingQuestions).where(eq(pendingQuestions.userId, user.id));
    expect(qs.length).toBe(1);
    // A malformed field from the page is dropped.
    expect(r!.answers.find((a) => a.key === "bad")).toBeUndefined();
    // The server queued no browser work: it never opens employer sites.
    const queued = await db.select().from(tasks).where(eq(tasks.userId, user.id));
    expect(queued.filter((t) => t.kind.startsWith("application."))).toEqual([]);
  });

  it("keeps accounts apart: another account gets nothing for this page", async () => {
    const { db } = await setup("bf-a");
    const other = await makeUser("bf-b");
    expect(await extension.planOnPage(db, other.user.id, URL_ON_PAGE, snapshot)).toBeNull();
  });

  it("refuses a page with no form", async () => {
    const { db, user } = await setup("bf-c");
    await expect(extension.planOnPage(db, user.id, URL_ON_PAGE, { fields: [] })).rejects.toMatchObject({ code: "no_form" });
  });
});
