import Link from "next/link";
import { ChevronRight } from "lucide-react";

/** A Configurações card that opens its page: the whole card is the link, it lifts on hover. */
export function SettingsCard({ href, title, hint }: { href: string; title: string; hint: string }) {
  return (
    <article className="relative flex flex-col gap-1 rounded-[12px] border border-hairline bg-paper p-4 pr-11 transition-[background-color,border-color,translate] duration-200 ease-soft hover:-translate-y-0.5 hover:border-stone/40 hover:bg-paper-sunk has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-brass">
      <h2 className="font-display text-lg leading-6 font-medium">
        <Link href={href} className="outline-none after:absolute after:inset-0">
          {title}
        </Link>
      </h2>
      <p className="text-sm leading-5 text-stone">{hint}</p>
      <ChevronRight
        aria-hidden
        className="absolute top-1/2 right-4 size-5 -translate-y-1/2 text-stone"
      />
    </article>
  );
}
