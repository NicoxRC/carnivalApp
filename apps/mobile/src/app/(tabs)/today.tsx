import { EmptyScreen } from "@/components/empty-screen";
import { useLanguage } from "@/i18n";

export default function TodayTab() {
  const { t } = useLanguage();
  return <EmptyScreen title={t("nav.today")} />;
}
