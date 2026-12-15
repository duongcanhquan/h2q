import { redirect } from "next/navigation";

type Props = { searchParams: Promise<{ project?: string }> };

export default async function ClientQuotePage({ searchParams }: Props) {
  const { project } = await searchParams;
  if (project) redirect(`/manage/${encodeURIComponent(project)}?tab=gia`);
  redirect("/manage");
}
