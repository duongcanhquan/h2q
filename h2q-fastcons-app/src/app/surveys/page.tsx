import { AppShell } from "@/components/layout/AppShell";
import { SurveyBoard } from "@/components/survey/SurveyBoard";

export default function SurveysPage() {
  return (
    <AppShell title="Kiểm tra thực địa" subtitle="Mỗi gói nối kiểm tra hiện trường với báo giá của chính gói đó." wide>
      <SurveyBoard />
    </AppShell>
  );
}
