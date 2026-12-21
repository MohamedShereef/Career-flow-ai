import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { QuestionsTab } from "../profile/_tabs/questions";

export const metadata = { title: "Questions" };

export default async function QuestionsPage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader title="Questions" subtitle="New questions from employers' forms that CareerFlow couldn't answer from your profile. Answer once and it's filled for you next time." />
      <QuestionsTab userId={user.id} />
    </>
  );
}
