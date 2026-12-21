import { afterAll, afterEach, describe, expect, it } from "vitest";
import { setAiTransportForTests } from "../src/ai";
import { renderCvPdf } from "../src/cv-pdf";
import * as cvReview from "../src/services/cv-review";
import { closeDb, makeUser, testDb } from "../../../test/helpers";

afterAll(closeDb);
afterEach(() => setAiTransportForTests(null));

const ORIGINAL = {
  name: "Omar Hassan",
  headline: "Site Engineer",
  contact: ["Cairo, Egypt", "omar@example.com"],
  summary: "I am a site engineer with 4 years of experience in residential towers.",
  highlights: [],
  experiences: [
    { title: "Site Engineer", employer: "Nile Builders", location: "Cairo", dates: "2022 - Present", bullets: ["Supervised finishing works for 3 residential towers.", "Prepared weekly progress reports for the client."] },
    { title: "Junior Engineer", employer: "Delta Contracting", location: "Giza", dates: "2020 - 2022", bullets: ["Checked shop drawings and material submittals."] },
  ],
  qualifications: ["BSc Civil Engineering, Cairo University, 2020"],
  skills: ["AutoCAD", "Primavera P6", "MS Excel"],
};

function fakeAi(improved: Record<string, unknown>) {
  setAiTransportForTests(async () => ({
    model: "gpt-5-mini",
    content: JSON.stringify({
      score: 61.4,
      verdict: "Solid site experience, but the bullets read as duties and the profile is in first person.",
      strengths: ["Clear reverse-chronological history"],
      issues: [{ area: "Profile", severity: "high", problem: "Written in first person.", fix: "Rewrite as a third-person-free profile aimed at the target role." }],
      atsChecks: [{ check: "Single column", pass: true, note: "" }],
      improved,
    }),
  }));
}

describe("CV review service", () => {
  it("reviews a client's CV and builds an improved PDF from the client's own facts only", async () => {
    const db = testDb();
    const { user } = await makeUser("cvr");
    const pdf = await renderCvPdf(ORIGINAL);
    const row = await cvReview.createReview(db, user.id, { clientName: "Omar Hassan", targetRole: "Senior Site Engineer", file: { name: "omar cv.pdf", bytes: pdf } });
    expect(row.status).toBe("pending");

    fakeAi({
      ...ORIGINAL,
      headline: "Senior Site Engineer | Residential Towers",
      summary: "Site engineer with 4 years in residential towers. Cut rework by 35% across all sites.",
      highlights: ["Supervised finishing works for 3 residential towers.", "Saved SAR 2M on finishing packages."],
      experiences: [
        ...ORIGINAL.experiences,
        { title: "Project Manager", employer: "Invented Holdings", location: null, dates: "2018 - 2020", bullets: ["Led a team."] },
      ],
    });
    const r = await cvReview.runReview(db, user.id, row.id);
    // Invented numbers and the invented employer are dropped; real facts stay.
    expect(r.improved.summary).toBe("Site engineer with 4 years in residential towers.");
    expect(r.improved.highlights).toEqual(["Supervised finishing works for 3 residential towers."]);
    expect(r.improved.experiences.map((e) => e.employer)).toEqual(["Nile Builders", "Delta Contracting"]);
    expect(r.removed).toEqual(expect.arrayContaining(["Saved SAR 2M on finishing packages.", "Project Manager - Invented Holdings"]));
    expect(r.review.score).toBe(61);

    const saved = await cvReview.getReview(db, user.id, row.id);
    expect(saved.status).toBe("done");
    const out = await cvReview.downloadImproved(db, user.id, row.id);
    expect(out.bytes.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(out.filename).toBe("Omar Hassan - Improved CV.pdf");
  });

  it("keeps each member's reviews private", async () => {
    const db = testDb();
    const { user: a } = await makeUser("cvr-a");
    const { user: b } = await makeUser("cvr-b");
    const row = await cvReview.createReview(db, a.id, { clientName: "Client", file: { name: "c.pdf", bytes: await renderCvPdf(ORIGINAL) } });
    await expect(cvReview.getReview(db, b.id, row.id)).rejects.toThrow();
    expect(await cvReview.listReviews(db, b.id)).toEqual([]);
  });

  it("refuses files that are not a PDF or Word CV", async () => {
    const db = testDb();
    const { user } = await makeUser("cvr-bad");
    await expect(cvReview.createReview(db, user.id, { clientName: "X", file: { name: "a.png", bytes: Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2]) } })).rejects.toThrow(/PDF or Word/);
  });
});
