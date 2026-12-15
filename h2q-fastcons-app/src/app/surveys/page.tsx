import { AppShell } from "@/components/layout/AppShell";
import { SurveyBoard } from "@/components/survey/SurveyBoard";

export default function SurveysPage() {
  return (
    <AppShell title="Thực địa" subtitle="Ghi chú và ảnh trước khi mở dự án." wide>
      <SurveyBoard />
    </AppShell>
  );
}
