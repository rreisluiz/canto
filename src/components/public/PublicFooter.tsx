import { LinkButton } from "@/components/kit";
import { EpopeiaLogo } from "@/components/Logo";
import { loadSiteTexts } from "@/lib/queries/public-texts";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";
import { CommunityFacts } from "./CommunityFacts";
import { wrap } from "./wrap";

/** The dark foot of the public pages: who the community is, when and where, and the team's way in. */
export async function PublicFooter() {
  const texts = await loadSiteTexts();
  return (
    <footer className="no-print mt-auto bg-night text-on-night">
      <div
        className={cn(
          wrap,
          "grid items-center gap-x-16 gap-y-8 py-10 lg:grid-cols-[auto_minmax(0,1fr)] lg:py-12",
        )}
      >
        <EpopeiaLogo className="h-[137px] w-[180px] text-white" dots="fill-gold-night" />
        <CommunityFacts texts={texts} />
        <div className="flex flex-col items-start gap-5 border-t border-on-night/25 pt-6 sm:flex-row sm:items-center sm:justify-between lg:col-span-2">
          {texts.slogan && <p>{texts.slogan}</p>}
          <LinkButton href="/entrar" variant="gold">
            {t.publicPages.team}
          </LinkButton>
        </div>
      </div>
    </footer>
  );
}
