import { redirect } from "next/navigation";

type Props = { searchParams: Promise<{ project?: string }> };

export default async function ReportsPage({ searchParams }: Props) {
  const { project } = await searchParams;
  if (project) redirect(`/manage/${encodeURIComponent(project)}?tab=bao-cao`);
  redirect("/manage");
}
