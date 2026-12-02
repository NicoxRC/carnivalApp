import { EmptyScreen } from "@/components/empty-screen";
import { useLanguage } from "@/i18n";

export default function ParadesTab() {
  const { t } = useLanguage();
  return <EmptyScreen title={t("nav.parades")} />;
}
