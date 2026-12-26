"use client";

import { useId, useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, Pencil, Plus } from "lucide-react";
import { Disclosure } from "@/components/Disclosure";
import { DragList, moved } from "@/components/DragList";
import { Empty, ErrorText, Field, textLink } from "@/components/kit";
import { RowMenu } from "@/components/RowMenu";
import { Button } from "@/components/ui/button";
import { fieldClass, Input } from "@/components/ui/input";
import { attempt, notSent } from "@/lib/attempt";
import {
  orderList,
  saveListItem,
  setListItemArchived,
  type ListItemInput,
  type ListKind,
} from "@/lib/actions/settings";
import { renderMarkdownLite } from "@/lib/domain/markdown";
import { t } from "@/i18n/pt-BR";

const copy = t.settingsLists;

/** The fields a list adds to its name. */
export type SettingsField = "public" | "visibility" | "template" | "body";

/** One item of a settings list. */
export type SettingsRow = {
  id: string;
  name: string;
  archived: boolean;
  /** A quiet line under the name ("Só para membros", "3 itens"). */
  detail?: string | null;
  /** A word after the name ("Celebração"). */
  tag?: string | null;
  /** A link on the row ("Editar o programa"). */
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
 * A Configurações list: its items in the order the pickers show them
 * (dragged, or Subir / Descer in the "⋯"), Editar in place, and Arquivar:
 * an archived item leaves the pickers and stays where it is used. Nothing is
 * deleted, so there is no question to answer before archiving.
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
  /** Tipos de evento: the models to pick from. */
  templates?: { id: string; name: string }[];
  addLabel: string;
  nameLabel?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<Draft>(draftOf(null));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const active = rows.filter((row) => !row.archived);
  const archived = rows.filter((row) => row.archived);
  const [order, setOrder] = useOptimistic(active.map((row) => row.id));
  const shown = order.flatMap((rowId) => active.find((row) => row.id === rowId) ?? []);

  const run = (action: () => Promise<string | null>, done?: () => void) =>
    startTransition(async () => {
      const failed = await attempt(action, notSent.message);
      setError(failed);
      if (!failed) done?.();
    });
  const move = (rowId: string, to: number) => {
    const next = moved(order, rowId, to);
    startTransition(async () => {
      setOrder(next);
      setError(await attempt(() => orderList(kind, next), notSent.message));
    });
  };
  const edit = (row: SettingsRow | null) => {
    setError(null);
    setDraft(draftOf(row));
    setOpen(row?.id ?? "new");
  };

  const form = (
    <form
      aria-label={draft.id ? copy.editItem(draft.name) : addLabel}
      onSubmit={(event) => {
        event.preventDefault();
        run(() => saveListItem(kind, draft), () => setOpen(null));
      }}
      className="my-2 flex animate-fade-down flex-col gap-4 rounded-lg bg-primary/10 px-5 py-5"
    >
      <Field label={nameLabel} htmlFor={`${id}-name`}>
        <Input
          id={`${id}-name`}
          required
          autoFocus
          maxLength={kind === "lembretes" ? 120 : 80}
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        />
      </Field>
      {fields.includes("public") && (
        <label className="flex min-h-11 cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={draft.public}
            onChange={(e) => setDraft({ ...draft, public: e.target.checked })}
            className="mt-1 size-5 shrink-0 accent-primary"
          />
          <span>
            {copy.pages.locais.public}
            <span className="block text-sm text-soft">{copy.pages.locais.publicHint}</span>
          </span>
        </label>
      )}
      {fields.includes("visibility") && (
        <Field label={copy.pages.categorias.visibility} htmlFor={`${id}-visibility`}>
          <select
            id={`${id}-visibility`}
            value={draft.visibility}
            onChange={(e) =>
              setDraft({ ...draft, visibility: e.target.value as Draft["visibility"] })
            }
            className={fieldClass}
          >
            {(["public", "members", "team"] as const).map((level) => (
              <option key={level} value={level}>
                {t.eventVisibility[level]}
              </option>
            ))}
          </select>
        </Field>
      )}
      {fields.includes("template") && (
        <Field label={copy.pages.categorias.template} htmlFor={`${id}-template`}>
          <select
            id={`${id}-template`}
            value={draft.templateId ?? ""}
            onChange={(e) => setDraft({ ...draft, templateId: e.target.value || null })}
            className={fieldClass}
          >
            <option value="">{copy.pages.categorias.noTemplate}</option>
            {templates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      {fields.includes("body") && (
        <Field
          label={copy.pages.lembretes.body}
          htmlFor={`${id}-body`}
          hint={copy.pages.lembretes.bodyHint}
        >
          <textarea
            id={`${id}-body`}
            rows={4}
            maxLength={2000}
            value={draft.body}
            onChange={(e) => setDraft({ ...draft, body: e.target.value })}
            className={fieldClass}
          />
        </Field>
      )}
      {fields.includes("body") && draft.body?.trim() && (
        <div
          className="markdown-lite rounded-md bg-page px-4 py-3"
          // Safe: renderMarkdownLite escapes everything typed.
          dangerouslySetInnerHTML={{ __html: renderMarkdownLite(draft.body) }}
        />
      )}
      {error && <ErrorText>{error}</ErrorText>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? t.kit.saving : t.kit.save}
        </Button>
        <Button type="button" variant="outline" onClick={() => setOpen(null)}>
          {t.kit.cancel}
        </Button>
      </div>
    </form>
  );

  const words = (row: SettingsRow) => (
    <span className="min-w-0 grow">
      <b>{row.name}</b>
      {row.tag && <span className="text-sm text-soft">, {row.tag}</span>}
      {row.detail && <span className="block text-sm text-soft">{row.detail}</span>}
      {row.link && (
        <Link href={row.link.href} className={textLink}>
          {row.link.label}
        </Link>
      )}
    </span>
  );

  return (
    <div className="max-w-3xl">
      {shown.length === 0 && open !== "new" && <Empty>{copy.empty}</Empty>}
      <DragList
        items={shown}
        nameOf={(row) => row.name}
        onMove={move}
        className="border-b border-line"
        rowClassName="border-t border-line"
        render={(row, handle, index) =>
          open === row.id ? (
            form
          ) : (
            <div className="flex min-h-[68px] items-center gap-2 py-2">
              {handle}
              {words(row)}
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={copy.editItem(row.name)}
                onClick={() => edit(row)}
              >
                <Pencil aria-hidden className="sm:hidden" />
                <span className="max-sm:sr-only">{copy.edit}</span>
              </Button>
              <RowMenu
                of={row.name}
                actions={[
                  index > 0 && {
                    label: t.kit.moveUp,
                    icon: ArrowUp,
                    onSelect: () => move(row.id, index - 1),
                  },
                  index < shown.length - 1 && {
                    label: t.kit.moveDown,
                    icon: ArrowDown,
                    onSelect: () => move(row.id, index + 1),
                  },
                  {
                    label: copy.archive,
                    icon: Archive,
                    onSelect: () => run(() => setListItemArchived(kind, row.id, true)),
                  },
                ]}
              />
            </div>
          )
        }
      />
      {open === "new" ? (
        form
      ) : (
        <Button type="button" variant="outline" className="mt-5" onClick={() => edit(null)}>
          <Plus aria-hidden />
          {addLabel}
        </Button>
      )}
      {error && open === null && (
        <div className="mt-4">
          <ErrorText>{error}</ErrorText>
        </div>
      )}
      {archived.length > 0 && (
        <Disclosure
          className="mt-8 border-y border-line"
          triggerClassName="font-bold"
          summary={copy.showArchived(archived.length)}
        >
          <ul className="pb-3">
            {archived.map((row) => (
              <li key={row.id} className="flex min-h-[60px] items-center gap-3 border-t border-line py-2">
                {words(row)}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pending}
                  aria-label={copy.restoreItem(row.name)}
                  onClick={() => run(() => setListItemArchived(kind, row.id, false))}
                >
                  <ArchiveRestore aria-hidden />
                  {copy.restore}
                </Button>
              </li>
            ))}
          </ul>
        </Disclosure>
      )}
      <p className="mt-6 text-soft">{copy.archivedHint}</p>
    </div>
  );
}
