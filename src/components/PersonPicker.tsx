"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { PersonChip } from "@/components/PersonName";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { searchPeople } from "@/lib/domain/people";
import type { PickerPerson } from "@/lib/queries/event-form";
import { t } from "@/i18n/pt-BR";

/** How many matches the list shows while typing. */
const MAX_MATCHES = 8;

/**
 * Picks people by name: the chosen ones as chips (× removes), and a search
 * that ignores accents ("debora" finds "Débora"). People without login are
 * listed like anyone. `note` adds a quiet word to a match (e.g. "já vê o
 * evento"); it never hides or reorders anyone. The list is small, so it is
 * filtered here, without asking the server.
 */
export function PersonPicker({
  label,
  people,
  selectedIds,
  onChange,
  meId,
  note,
  describedBy,
}: {
  label: string;
  people: readonly PickerPerson[];
  selectedIds: readonly string[];
  onChange: (ids: string[]) => void;
  meId: string;
  note?: (person: PickerPerson) => string | null;
  describedBy?: string;
}) {
  const [query, setQuery] = useState("");
  const byId = new Map(people.map((p) => [p.id, p]));
  const selected = selectedIds.flatMap((id) => byId.get(id) ?? []);
  const matches =
    query.trim() === ""
      ? []
      : searchPeople(
          people.filter((p) => !selectedIds.includes(p.id)),
          query,
        ).slice(0, MAX_MATCHES);

  return (
    <div className="flex flex-col gap-2">
      {selected.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {selected.map((person) => (
            <li key={person.id} className="inline-flex max-w-full items-center">
              <PersonChip
                name={person.name}
                photoPath={person.photoPath}
                isMe={person.id === meId}
                after={
                  <>
                    {!person.hasLogin && (
                      <span className="text-xs text-soft">· {t.eventForm.noLogin}</span>
                    )}
                    {/* The icon is 16 px; ::after grows the touch area to 44 px. */}
                    <button
                      type="button"
                      aria-label={t.eventForm.removeGuest(person.name)}
                      onClick={() => onChange(selectedIds.filter((id) => id !== person.id))}
                      className="relative inline-flex text-soft after:absolute after:-inset-3.5 hover:text-ink focus-visible:outline-2 focus-visible:outline-gold"
                    >
                      <X aria-hidden className="size-4" />
                    </button>
                  </>
                }
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-soft">{t.eventForm.noGuests}</p>
      )}

      <Command
        label={label}
        shouldFilter={false}
        className="h-auto rounded-md border border-line bg-surface has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-gold"
      >
        <CommandInput
          value={query}
          onValueChange={setQuery}
          placeholder={t.eventForm.searchPeople}
          aria-describedby={describedBy}
          className="h-11 text-base"
        />
        {query.trim() !== "" && (
          <CommandList>
            <CommandEmpty className="px-3 py-3 text-sm text-soft">{t.eventForm.noPeople}</CommandEmpty>
            {matches.map((person) => {
              const extra = [note?.(person), !person.hasLogin && t.eventForm.noLogin].filter(Boolean);
              return (
                <CommandItem
                  key={person.id}
                  value={person.id}
                  onSelect={() => {
                    onChange([...selectedIds, person.id]);
                    setQuery("");
                  }}
                  className="flex min-h-11 items-center justify-between gap-2 px-3 text-base"
                >
                  <PersonChip name={person.name} photoPath={person.photoPath} isMe={person.id === meId} />
                  {extra.length > 0 && <span className="text-xs text-soft">{extra.join(" · ")}</span>}
                </CommandItem>
              );
            })}
          </CommandList>
        )}
      </Command>
    </div>
  );
}
