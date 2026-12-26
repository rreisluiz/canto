import Link from "next/link";
import { ChevronLeft } from "lucide-react";

/** "‹ Configurações" above a title: the page this one belongs to. */
export function CrumbLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="no-print inline-flex min-h-11 items-center gap-1 hover:underline">
      <ChevronLeft aria-hidden className="size-4" />
      {children}
    </Link>
  );
}
