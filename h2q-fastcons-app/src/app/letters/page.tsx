import { AppShell } from "@/components/layout/AppShell";
import { LetterBoard } from "@/components/manage/LetterBoard";

export default function LettersPage() {
  return (
    <AppShell title="Công văn" subtitle="Sổ văn bản đến và sổ văn bản đi. Số trong năm không trùng và không xóa." wide>
      <LetterBoard />
    </AppShell>
  );
}
