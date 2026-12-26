"use client";

import { Ellipsis, type LucideIcon } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

export type RowAction = {
  label: string;
  icon?: LucideIcon;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
};

/** "⋯": everything a row can do, for who can't drag or swipe. */
export function RowMenu({ of, actions }: { of: string; actions: (RowAction | null | false)[] }) {
  const list = actions.filter((action): action is RowAction => Boolean(action));
  if (list.length === 0) return null;
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        aria-label={`${t.kit.more}: ${of}`}
        className="no-print grid size-11 shrink-0 place-items-center rounded-md hover:bg-sunken focus-visible:outline-3 focus-visible:outline-gold data-[state=open]:bg-sunken"
      >
        <Ellipsis aria-hidden className="size-6" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          className="z-50 min-w-56 rounded-lg border border-line bg-surface p-1.5 text-ink shadow-lg"
        >
          {list.map(({ label, icon: Icon, onSelect, danger, disabled }) => (
            <DropdownMenu.Item
              key={label}
              disabled={disabled}
              onSelect={onSelect}
              className={cn(
                "flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 font-semibold outline-none data-[disabled]:opacity-45 data-[highlighted]:bg-sunken",
                danger && "text-danger",
              )}
            >
              {Icon && <Icon aria-hidden className="size-5" />}
              {label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
