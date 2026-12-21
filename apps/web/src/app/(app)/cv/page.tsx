import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { DocumentsTab } from "../profile/_tabs/documents";

export const metadata = { title: "My CV" };

export default async function CvPage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader title="My CV" subtitle="Your original CV and every tailored version. Upload a new CV any time; CareerFlow reads it and asks you to confirm what changed." />
      <DocumentsTab userId={user.id} />
    </>
  );
}
