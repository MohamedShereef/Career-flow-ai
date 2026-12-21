"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AppError, ai, cvReview } from "@careerflow/core";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { optStr, runAction, str, type ActionState } from "@/lib/action";

export async function createCvReviewAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  let id: string | null = null;
  const state = await runAction(async () => {
    const file = fd.get("file");
    if (!(file instanceof File) || file.size === 0) throw new AppError("no_file", "Choose the client's CV.");
    const row = await cvReview.createReview(db(), user.id, {
      clientName: str(fd, "clientName"),
      targetRole: optStr(fd, "targetRole"),
      file: { name: file.name, bytes: Buffer.from(await file.arrayBuffer()) },
    });
    id = row.id;
    if (!ai.aiConfigured()) return "Saved. The review runs once the AI engine is connected.";
    try {
      await cvReview.runReview(db(), user.id, row.id);
    } catch (err) {
      const why = err instanceof AppError ? err.userMessage : "the review step failed.";
      return `Saved, but the review didn't finish: ${why}`;
    }
  });
  revalidatePath("/cv-review");
  if (id && state?.ok) redirect(`/cv-review/${id}`);
  return state;
}

export async function rerunCvReviewAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const state = await runAction(async () => {
    await cvReview.runReview(db(), user.id, str(fd, "id"));
    return "Review finished.";
  });
  revalidatePath(`/cv-review/${str(fd, "id")}`);
  return state;
}
