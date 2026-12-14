import { redirect } from "next/navigation";

type Props = { searchParams: Promise<{ project?: string }> };

export default async function ReportsPage({ searchParams }: Props) {
  const { project } = await searchParams;
  redirect(project ? `/cost?project=${encodeURIComponent(project)}` : "/cost");
}
