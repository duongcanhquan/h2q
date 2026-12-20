import { RulesBoard } from "@/components/rules/RulesBoard";

export default async function RulesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; q?: string }>;
}) {
  const params = await searchParams;
  return <RulesBoard initialTab={params.tab} initialQuery={params.q} />;
}
