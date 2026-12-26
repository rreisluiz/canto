import Link from "next/link";
import { ChevronRight } from "lucide-react";

/** A Configurações card that opens its page: the whole card is the link, it lifts on hover. */
export function SettingsCard({ href, title, hint }: { href: string; title: string; hint: string }) {
  return (
    <article className="relative flex flex-col gap-1 rounded-lg border border-line bg-surface p-4 pr-11 transition-[background-color,border-color,translate] duration-200 ease-soft hover:-translate-y-0.5 hover:border-soft/40 hover:bg-sunken has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-gold">
      <h2 className="text-section font-extrabold tracking-tight">
        <Link href={href} className="outline-none after:absolute after:inset-0">
          {title}
        </Link>
      </h2>
      <p className="text-sm text-soft">{hint}</p>
      <ChevronRight
        aria-hidden
        className="absolute top-1/2 right-4 size-5 -translate-y-1/2 text-soft"
      />
    </article>
  );
}
