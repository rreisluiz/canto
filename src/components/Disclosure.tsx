"use client";

import { ChevronDown } from "lucide-react";
import { Collapsible } from "radix-ui";
import { cn } from "@/lib/utils";

/**
 * An accordion: `summary` is the button that opens and closes it, with a
 * chevron that turns; the content slides open and closed (its height
 * animates, tw-animate-css's collapsible keyframes). Use it for a page's
 * secondary parts and options (Orientações, Responder por função,
 * Indisponibilidade, Repetição…), not for what everyone needs at once.
 * Closed content is not rendered: put nothing there that must print.
 */
export function Disclosure({
  summary,
  children,
  defaultOpen = false,
  open,
  onOpenChange,
  className,
  triggerClassName,
  contentClassName,
}: {
  summary: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
  /** Controlled: with `onOpenChange`, the parent decides. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  triggerClassName?: string;
  contentClassName?: string;
}) {
  return (
    <Collapsible.Root
      defaultOpen={defaultOpen}
      open={open}
      onOpenChange={onOpenChange}
      className={className}
    >
      <Collapsible.Trigger
        className={cn(
          "flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-[8px] text-left font-medium focus-visible:outline-2 focus-visible:outline-brass",
          triggerClassName,
        )}
      >
        <span className="flex min-w-0 grow flex-wrap items-center gap-x-2 gap-y-1">{summary}</span>
        {/* Turns with this trigger's own state (nested accordions don't mix). */}
        <ChevronDown
          aria-hidden
          className="size-4 shrink-0 text-stone [[data-state=open]>&]:rotate-180"
        />
      </Collapsible.Trigger>
      <Collapsible.Content
        className={cn(
          "overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down",
          contentClassName,
        )}
      >
        {children}
      </Collapsible.Content>
    </Collapsible.Root>
  );
}
