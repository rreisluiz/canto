import Link from "next/link";
import { t } from "@/i18n/pt-BR";

export function AppHeader() {
  return (
    <header className="no-print sticky top-0 z-10 bg-chrome text-on-chrome">
      <div className="mx-auto flex h-14 max-w-[640px] items-center px-4">
        <Link href="/" className="font-display text-[22px] font-medium leading-7">
          {t.app.name}
        </Link>
      </div>
    </header>
  );
}
