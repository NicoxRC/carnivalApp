import { EmptyScreen } from "@/components/empty-screen";
import { useLanguage } from "@/i18n";

export default function MapTab() {
  const { t } = useLanguage();
  return <EmptyScreen title={t("nav.map")} />;
}
