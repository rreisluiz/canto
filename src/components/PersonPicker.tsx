"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { PersonName } from "@/components/PersonName";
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
            <li
              key={person.id}
              className="inline-flex items-center rounded-[6px] bg-paper-sunk pl-2 text-sm leading-5"
            >
              <PersonName name={person.name} isMe={person.id === meId} />
              {!person.hasLogin && <span className="ml-1 text-stone">· {t.eventForm.noLogin}</span>}
              <button
                type="button"
                aria-label={t.eventForm.removeGuest(person.name)}
                onClick={() => onChange(selectedIds.filter((id) => id !== person.id))}
                className="inline-flex size-11 items-center justify-center rounded-[6px] text-stone hover:text-ink focus-visible:outline-2 focus-visible:outline-brass"
              >
                <X aria-hidden className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-stone">{t.eventForm.noGuests}</p>
      )}

      <Command
        label={label}
        shouldFilter={false}
        className="h-auto rounded-[8px] border border-hairline bg-paper has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-brass"
      >
        <CommandInput
          value={query}
          onValueChange={setQuery}
          placeholder={t.eventForm.searchPeople}
          aria-describedby={describedBy}
          className="h-11 text-[15px]"
        />
        {query.trim() !== "" && (
          <CommandList>
            <CommandEmpty className="px-3 py-3 text-sm text-stone">{t.eventForm.noPeople}</CommandEmpty>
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
                  className="flex min-h-11 items-center justify-between gap-2 px-3 text-[15px]"
                >
                  <span>
                    <PersonName name={person.name} isMe={person.id === meId} />
                  </span>
                  {extra.length > 0 && <span className="text-xs text-stone">{extra.join(" · ")}</span>}
                </CommandItem>
              );
            })}
          </CommandList>
        )}
      </Command>
    </div>
  );
}
