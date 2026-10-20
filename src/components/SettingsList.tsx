"use client";

import { useId, useState, useTransition } from "react";
import Link from "next/link";
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  ChevronRight,
  CircleAlert,
  Pencil,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  moveListItem,
  saveListItem,
  setListItemArchived,
  type ListItemInput,
  type ListKind,
} from "@/lib/actions/settings";
import { renderMarkdownLite } from "@/lib/domain/markdown";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const copy = t.settingsLists;
const control =
  "min-h-11 w-full rounded-[8px] border border-hairline bg-paper px-3 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-brass";
const labelText = "text-sm leading-5 font-medium";
const iconButton = "size-11 text-stone hover:bg-paper-sunk hover:text-ink";
const ghost = "h-11 gap-1.5 px-2 text-sm text-ink hover:bg-paper-sunk";

/** The fields a list adds to its name. */
export type SettingsField = "public" | "visibility" | "template" | "body";

/** One item of a settings list. */
export type SettingsRow = {
  id: string;
  name: string;
  archived: boolean;
  /** A quiet line under the name ("fora da agenda pública", "3 itens"). */
  detail?: string | null;
  /** A neutral tag after the name ("Celebração"). */
  tag?: string | null;
  /** A link on the row ("Editar a programação"). */
  link?: { href: string; label: string } | null;
  public?: boolean;
  visibility?: "public" | "members" | "team";
  templateId?: string | null;
  body?: string;
};

type Draft = Omit<ListItemInput, "id"> & { id: string | null };

const draftOf = (row: SettingsRow | null): Draft => ({
  id: row?.id ?? null,
  name: row?.name ?? "",
  public: row?.public ?? true,
  visibility: row?.visibility ?? "members",
  templateId: row?.templateId ?? null,
  body: row?.body ?? "",
});

/**
 * A Configurações list (Step 7.6): its items in order with ↑ ↓, Editar in
 * place (the name and the list's own fields), Arquivar / Restaurar (an
 * archived item leaves the pickers and stays on old events; nothing is
 * deleted), "Mostrar arquivados", and "+ Novo …" at the end.
 */
export function SettingsList({
  kind,
  rows,
  fields = [],
  templates = [],
  addLabel,
  nameLabel = copy.name,
}: {
  kind: ListKind;
  rows: SettingsRow[];
  fields?: SettingsField[];
  /** Categorias: the templates to pick from. */
  templates?: { id: string; name: string }[];
  addLabel: string;
  nameLabel?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<Draft>(draftOf(null));
  const [showArchived, setShowArchived] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const active = rows.filter((row) => !row.archived);
  const archived = rows.filter((row) => row.archived);
  const shown = showArchived ? [...active, ...archived] : active;

  const run = (action: () => Promise<string | null>, done?: () => void) =>
    startTransition(async () => {
      const failed = await action();
      setError(failed);
      if (!failed) done?.();
    });

  const edit = (row: SettingsRow | null) => {
    setError(null);
    setDraft(draftOf(row));
    setOpen(row?.id ?? "new");
  };

  const form = (
    <div
      role="group"
      aria-label={draft.id ? copy.editItem(draft.name) : addLabel}
      className="flex animate-fade-down flex-col gap-3 px-4 py-4"
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-name`} className={labelText}>
          {nameLabel}
        </label>
        <Input
          id={`${id}-name`}
          required
          maxLength={kind === "lembretes" ? 120 : 80}
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          className="h-11 bg-paper text-[15px]"
        />
      </div>
      {fields.includes("public") && (
        <label className="flex min-h-11 items-center gap-3 text-[15px]">
          <input
            type="checkbox"
            checked={draft.public}
            onChange={(e) => setDraft({ ...draft, public: e.target.checked })}
            className="size-5 accent-[var(--ink)]"
          />
          {t.settingsLists.pages.locais.public}
        </label>
      )}
      {fields.includes("visibility") && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-visibility`} className={labelText}>
            {t.settingsLists.pages.categorias.visibility}
          </label>
          <select
            id={`${id}-visibility`}
            value={draft.visibility}
            onChange={(e) => setDraft({ ...draft, visibility: e.target.value as Draft["visibility"] })}
            className={control}
          >
            {(["public", "members", "team"] as const).map((level) => (
              <option key={level} value={level}>
                {t.eventVisibility[level]}
              </option>
            ))}
          </select>
        </div>
      )}
      {fields.includes("template") && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-template`} className={labelText}>
            {t.settingsLists.pages.categorias.template}
          </label>
          <select
            id={`${id}-template`}
            value={draft.templateId ?? ""}
            onChange={(e) => setDraft({ ...draft, templateId: e.target.value || null })}
            className={control}
          >
            <option value="">{t.settingsLists.pages.categorias.noTemplate}</option>
            {templates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.name}
              </option>
            ))}
          </select>
        </div>
      )}
      {fields.includes("body") && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-body`} className={labelText}>
            {t.settingsLists.pages.lembretes.body}
          </label>
          <textarea
            id={`${id}-body`}
            rows={4}
            maxLength={2000}
            value={draft.body}
            onChange={(e) => setDraft({ ...draft, body: e.target.value })}
            aria-describedby={`${id}-body-hint`}
            className={cn(control, "py-2.5 leading-[22px]")}
          />
          <p id={`${id}-body-hint`} className="text-sm leading-5 text-stone">
            {t.settingsLists.pages.lembretes.bodyHint}
          </p>
          {draft.body?.trim() && (
            <div
              className="markdown-lite rounded-[8px] bg-paper-sunk px-3 py-2.5 text-sm leading-5"
              // Safe: renderMarkdownLite escapes everything typed.
              dangerouslySetInnerHTML={{ __html: renderMarkdownLite(draft.body) }}
            />
          )}
        </div>
      )}
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => run(() => saveListItem(kind, draft), () => setOpen(null))}
          className="h-11 border-hairline bg-paper text-[15px] font-semibold text-ink shadow-none hover:bg-paper-sunk"
        >
          {pending ? copy.saving : draft.id ? copy.save : copy.add}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(null)} className="h-11 text-[15px]">
          {copy.cancel}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="overflow-hidden rounded-[12px] border border-hairline bg-paper">
        {shown.length === 0 && open !== "new" && (
          <p className="px-4 py-3 text-[15px] text-stone">{copy.empty}</p>
        )}
        <ol className="stagger">
          {shown.map((row) => {
            const index = active.indexOf(row);
            return (
              <li key={row.id} className="border-t border-hairline first:border-t-0">
                {open === row.id ? (
                  form
                ) : (
                  <div className={cn("flex items-center gap-2 py-1.5 pr-2 pl-4", row.archived && "bg-paper-sunk/50")}>
                    <div className="flex min-w-0 grow flex-col py-1.5">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className={cn("text-[15px] leading-[22px] font-medium", row.archived && "text-stone")}>
                          {row.name}
                        </span>
                        {row.tag && (
                          <span className="rounded-[6px] bg-paper-sunk px-2 py-0.5 text-xs leading-4 font-medium text-ink">
                            {row.tag}
                          </span>
                        )}
                        {row.archived && (
                          <span className="inline-flex items-center gap-1 rounded-[6px] bg-paper-sunk px-2 py-0.5 text-xs leading-4 font-medium text-stone">
                            <Archive aria-hidden className="size-3.5" />
                            {copy.archived}
                          </span>
                        )}
                      </span>
                      {row.detail && <span className="text-sm leading-5 text-stone">{row.detail}</span>}
                      {row.link && (
                        <Link
                          href={row.link.href}
                          className="inline-flex min-h-11 items-center gap-0.5 self-start text-sm font-medium text-ink underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-brass"
                        >
                          {row.link.label}
                          <ChevronRight aria-hidden className="size-4" />
                        </Link>
                      )}
                    </div>
                    {!row.archived && (
                      <>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={pending}
                          onClick={() => run(() => moveListItem(kind, row.id, "up"))}
                          aria-label={copy.moveUp(row.name)}
                          className={cn(iconButton, index === 0 && "invisible")}
                        >
                          <ArrowUp aria-hidden />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={pending}
                          onClick={() => run(() => moveListItem(kind, row.id, "down"))}
                          aria-label={copy.moveDown(row.name)}
                          className={cn(iconButton, index === active.length - 1 && "invisible")}
                        >
                          <ArrowDown aria-hidden />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => edit(row)}
                          aria-label={copy.editItem(row.name)}
                          className={ghost}
                        >
                          <Pencil aria-hidden className="size-4" />
                          <span className="max-sm:sr-only">{copy.edit}</span>
                        </Button>
                      </>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={pending}
                      onClick={() => run(() => setListItemArchived(kind, row.id, !row.archived))}
                      aria-label={row.archived ? copy.restoreItem(row.name) : copy.archiveItem(row.name)}
                      className={cn(ghost, "text-stone hover:text-ink")}
                    >
                      {row.archived ? (
                        <ArchiveRestore aria-hidden className="size-4" />
                      ) : (
                        <Archive aria-hidden className="size-4" />
                      )}
                      <span className="max-sm:sr-only">{row.archived ? copy.restore : copy.archive}</span>
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
          {open === "new" && <li className="border-t border-hairline first:border-t-0">{form}</li>}
        </ol>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        {open !== "new" && (
          <Button
            type="button"
            variant="outline"
            onClick={() => edit(null)}
            className="h-11 gap-1.5 border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk"
          >
            <Plus aria-hidden className="size-4" />
            {addLabel}
          </Button>
        )}
        {archived.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => setShowArchived(!showArchived)}
            className="h-11 text-sm text-stone hover:text-ink"
          >
            {showArchived ? copy.hideArchived : copy.showArchived(archived.length)}
          </Button>
        )}
      </div>
      <p className="text-xs leading-4 text-stone">{copy.archivedHint}</p>

      {error && (
        <p role="alert" className="flex items-start gap-1.5 text-sm text-wine">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
