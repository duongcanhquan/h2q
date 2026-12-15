import { redirect } from "next/navigation";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function ProjectReportPage({ params }: Props) {
  const { id } = await params;
  redirect(`/project/${encodeURIComponent(decodeURIComponent(id))}/diary`);
}
