import { AppShell } from "@/components/layout/AppShell";
import { SurveyBoard } from "@/components/survey/SurveyBoard";

export default function SurveysPage() {
  return (
    <AppShell title="Kiểm tra thực địa" subtitle="Ghi chú và ảnh hiện trường. Báo giá là cửa riêng của người được phân quyền." wide>
      <SurveyBoard />
    </AppShell>
  );
}
