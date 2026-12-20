import { AppShell } from "@/components/layout/AppShell";
import { SurveyBoard } from "@/components/survey/SurveyBoard";

export default function SurveysPage() {
  return (
    <AppShell title="Thực địa" wide>
      <SurveyBoard />
    </AppShell>
  );
}
