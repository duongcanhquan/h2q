import { AppShell } from "@/components/layout/AppShell";
import { LetterBoard } from "@/components/manage/LetterBoard";

export default function LettersPage() {
  return (
    <AppShell title="Công văn" wide>
      <LetterBoard />
    </AppShell>
  );
}
