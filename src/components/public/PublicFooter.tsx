import { LinkButton } from "@/components/kit";
import { Logo } from "@/components/Logo";
import { loadSiteTexts } from "@/lib/queries/public-texts";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";
import { wrap } from "./wrap";

/** The dark foot of the public pages: the community's sentence and the team's way in. */
export async function PublicFooter() {
  const { slogan } = await loadSiteTexts();
  return (
    <footer className="no-print mt-auto bg-night text-on-night">
      <div
        className={cn(
          wrap,
          "flex flex-col items-start gap-6 py-10 lg:flex-row lg:items-center lg:justify-between",
        )}
      >
        <Logo onDark />
        {slogan && <p>{slogan}</p>}
        <LinkButton href="/entrar" variant="gold">
          {t.publicPages.team}
        </LinkButton>
      </div>
    </footer>
  );
}
