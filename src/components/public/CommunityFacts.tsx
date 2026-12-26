import { AtSign, Clock, MapPin } from "lucide-react";
import { instagramAccount, mapHref, type SiteTexts } from "@/lib/domain/site-texts";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const copy = t.publicPages;

/** When, where and the Instagram of the community. An empty text hides its part. */
export function CommunityFacts({ texts, className }: { texts: SiteTexts; className?: string }) {
  const map = mapHref(texts);
  const instagram = instagramAccount(texts.instagram);
  if (!texts.service_time && !texts.address && !instagram) return null;
  return (
    <dl className={cn("grid gap-x-10 gap-y-5 sm:grid-cols-3", className)}>
      {texts.service_time && (
        <Fact icon={Clock} name={copy.when}>
          {texts.service_time}
        </Fact>
      )}
      {texts.address && (
        <Fact icon={MapPin} name={copy.where}>
          {map ? <OutLink href={map}>{texts.address}</OutLink> : texts.address}
        </Fact>
      )}
      {instagram && (
        <Fact icon={AtSign} name={copy.instagram}>
          <OutLink href={instagram.href}>{instagram.name}</OutLink>
        </Fact>
      )}
    </dl>
  );
}

function Fact({
  icon: Icon,
  name,
  children,
}: {
  icon: typeof Clock;
  name: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] content-start gap-x-3">
      <dt className="contents">
        <Icon aria-hidden className="mt-0.5 size-6" />
        <span className="font-extrabold">{name}</span>
      </dt>
      <dd className="col-start-2">{children}</dd>
    </div>
  );
}

function OutLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="-my-2 inline-block rounded-md py-2 underline underline-offset-4 [overflow-wrap:anywhere]"
    >
      {children}
      <span className="sr-only"> {t.common.opensInNewTab}</span>
    </a>
  );
}
