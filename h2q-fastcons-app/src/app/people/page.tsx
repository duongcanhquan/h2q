import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { PeopleBoard } from "@/components/manage/PeopleBoard";

export default function PeoplePage() {
  return (
    <AppShell title="Nhân sự" wide>
      <Suspense fallback={null}>
        <PeopleBoard />
      </Suspense>
    </AppShell>
  );
}
