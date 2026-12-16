import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { PeopleBoard } from "@/components/manage/PeopleBoard";

export default function PeoplePage() {
  return (
    <AppShell title="Nhân sự" subtitle="Hồ sơ, ngày công, tăng ca, thưởng và phiếu lương." wide>
      <Suspense fallback={null}>
        <PeopleBoard />
      </Suspense>
    </AppShell>
  );
}
