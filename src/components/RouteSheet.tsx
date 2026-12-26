"use client";

import { useRouter } from "next/navigation";
import { Sheet } from "@/components/Sheet";

/** A panel that is part of the address (`?pessoa=…`): closing it goes to `backHref`. */
export function RouteSheet({
  title,
  backHref,
  children,
}: {
  title: string;
  backHref: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  return (
    <Sheet open onClose={() => router.push(backHref, { scroll: false })} title={title}>
      {children}
    </Sheet>
  );
}
