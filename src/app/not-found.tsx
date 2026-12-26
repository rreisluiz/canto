import Link from "next/link";
import { PlainPage } from "@/components/PlainPage";
import { t } from "@/i18n/pt-BR";

// Any unknown address, in pt-BR (Next's own 404 is in English). It sits
// outside (app), so there is no menu; Início sends signed-out people to
// /entrar.
export default function NotFound() {
  return (
    <PlainPage line={t.auth.line}>
      <h1 className="text-title font-extrabold">{t.notFound.title}</h1>
      <p className="text-soft">{t.notFound.body}</p>
      <Link
        href="/"
        className="inline-flex min-h-12 items-center self-start rounded-md bg-primary px-6 font-bold text-on-primary"
      >
        {t.common.goHome}
      </Link>
    </PlainPage>
  );
}
