import { t } from "@/i18n/pt-BR";

// Also the <Suspense> boundary that lets pages read the session.
export default function Loading() {
  return <p className="text-sm text-stone">{t.common.loading}</p>;
}
