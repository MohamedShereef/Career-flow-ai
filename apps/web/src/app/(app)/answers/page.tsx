import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { AnswersTab } from "../profile/_tabs/answers";

export const metadata = { title: "Saved answers" };

export default async function AnswersPage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader title="Saved answers" subtitle="What application forms keep asking: salary, notice period, visa and the rest. Saved once, reused on every form. Consent and declarations are never saved: you tick those yourself." />
      <AnswersTab userId={user.id} />
    </>
  );
}
