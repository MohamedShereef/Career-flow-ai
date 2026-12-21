import { NextResponse } from "next/server";
import { AppError, extension } from "@careerflow/core";
import { db } from "@/lib/db";
import { extensionUser, unauthorized } from "@/lib/extension-auth";

export const dynamic = "force-dynamic";

/** The extension read the employer's form in the user's Chrome: answer its fields. */
export async function POST(req: Request) {
  const userId = await extensionUser(req);
  if (!userId) return unauthorized();
  const body = (await req.json().catch(() => null)) as { url?: string; snapshot?: unknown } | null;
  if (!body?.url || body.url.length > 2000) return NextResponse.json({ error: "Missing page link." }, { status: 400 });
  try {
    const data = await extension.planOnPage(db(), userId, body.url, body.snapshot);
    if (!data) return NextResponse.json({ error: "No CareerFlow application matches this page." }, { status: 404 });
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.userMessage }, { status: 409 });
    throw err;
  }
}
