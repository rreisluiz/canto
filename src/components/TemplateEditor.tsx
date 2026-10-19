"use client";

import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, CircleAlert, Music, Pencil, Plus, TriangleAlert } from "lucide-react";
import { ProgramItemForm, type ProgramItemValues } from "@/components/ProgramItemForm";
import { VisibilityTag } from "@/components/VisibilityTag";
import { Button } from "@/components/ui/button";
import { moveTemplateItem } from "@/lib/actions/template";
import { templateItemTimes } from "@/lib/domain/template";
import type { TemplateItem } from "@/lib/domain/types";
import type { PositionGroup } from "@/lib/queries/programacao";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

// Desktop columns: Início, Item, Tipo, Visível, Precisa de, actions.
const columns = "md:grid-cols-[56px_minmax(0,1fr)_120px_96px_180px_148px]";
const iconButton =
  "size-11 text-ink hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-brass";
const chip =
  "inline-flex shrink-0 items-center gap-1 rounded-[6px] bg-paper-sunk px-2 py-0.5 text-xs leading-4 font-medium text-ink";

/**
 * The Modelo da Celebração's program, edited like a program (the same item
 * form, ↑ ↓, "Adicionar item"). Times show as clock times from the
 * schedule's `startTime` and are stored as minutes from it. Instead of
 * people and songs, each item shows what it needs: a position and "Música".
 * One form open at a time.
 */
export function TemplateEditor({
  templateId,
  startTime,
  items,
  types,
  positions,
}: {
  templateId: string;
  /** "09:30" */
  startTime: string;
  items: (TemplateItem & { id: string })[];
  types: { id: string; name: string }[];
  positions: PositionGroup[];
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const typeNames = new Map(types.map((type) => [type.id, type.name]));
  const positionLabels = new Map(
    positions.flatMap((g) => g.positions.map((p) => [p.id, `${g.ministry} · ${p.name}`] as const)),
  );

  const valuesOf = (item: TemplateItem): ProgramItemValues => ({
    ...templateItemTimes(startTime, item),
    title: item.title,
    description: item.description ?? "",
    typeId: item.typeId,
    visibility: item.visibility === "ministry" ? "team" : item.visibility,
    neededPositionId: item.neededPositionId,
    needsSong: item.needsSong,
  });
  const move = (item: { id: string }, direction: "up" | "down") =>
    startTransition(async () => {
      setError(null);
      const answer = await moveTemplateItem({ templateId, itemId: item.id, direction });
      if (answer.status === "error") setError(answer.message);
    });

  const last = items.at(-1);
  const newItem: ProgramItemValues = {
    start: last ? templateItemTimes(startTime, last).start : startTime,
    end: "",
    title: "",
    description: "",
    typeId: null,
    visibility: "public",
    neededPositionId: null,
    needsSong: false,
  };

  return (
    // When the desktop columns don't fit, the table scrolls inside its box.
    <section className="overflow-x-auto rounded-[12px] border border-hairline bg-paper">
      {error && (
        <p role="alert" className="flex items-start gap-1.5 px-4 pt-3 text-sm text-wine">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}

      <div
        aria-hidden
        className={cn(
          "hidden gap-3 border-b border-hairline px-4 py-2.5 text-xs leading-4 font-semibold text-stone md:grid",
          columns,
        )}
      >
        <span>{t.template.columns.start}</span>
        <span>{t.template.columns.item}</span>
        <span>{t.template.columns.type}</span>
        <span>{t.template.columns.visibility}</span>
        <span>{t.template.columns.needs}</span>
      </div>

      {items.length === 0 && (
        <p className="px-4 py-3 text-[15px] leading-[22px] text-stone">{t.template.empty}</p>
      )}

      <ol className="stagger">
        {items.map((item, i) => {
          const times = templateItemTimes(startTime, item);
          const outOfOrder = i > 0 && item.offsetMinutes < items[i - 1].offsetMinutes;
          return (
            <li key={item.id} className="border-t border-hairline first:border-t-0">
              {open === item.id ? (
                <ProgramItemForm
                  target={{ kind: "template", templateId }}
                  itemId={item.id}
                  itemTitle={item.title}
                  initial={valuesOf(item)}
                  types={types}
                  positions={positions}
                  onDone={() => setOpen(null)}
                />
              ) : (
                <div
                  className={cn(
                    "grid grid-cols-[52px_minmax(0,1fr)] gap-x-3 gap-y-1.5 px-4 py-3 md:items-center",
                    columns,
                  )}
                >
                  <span className="tabular text-[15px] leading-5 font-medium">{times.start}</span>
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="text-sm leading-5 font-medium">{item.title}</span>
                    {(item.description || times.end) && (
                      <span className="text-[13px] leading-[18px] text-stone">
                        {[item.description, times.end && t.program.until(times.end)]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    )}
                    {outOfOrder && (
                      <span className="flex items-center gap-1 text-[13px] leading-[18px] text-amber">
                        <TriangleAlert aria-hidden className="size-3.5 shrink-0" />
                        {t.programEditor.outOfOrder}
                      </span>
                    )}
                  </div>
                  <span className="col-start-2 text-sm leading-5 text-stone md:col-start-auto">
                    {item.typeId ? typeNames.get(item.typeId) : null}
                  </span>
                  <span className="col-start-2 md:col-start-auto">
                    <VisibilityTag level={item.visibility} />
                  </span>
                  <span className="col-start-2 flex flex-wrap gap-1.5 md:col-start-auto">
                    {item.neededPositionId && (
                      <span className="text-sm leading-5">
                        {positionLabels.get(item.neededPositionId)}
                      </span>
                    )}
                    {item.needsSong && (
                      <span className={chip}>
                        <Music aria-hidden className="size-3.5" />
                        {t.template.needsSong}
                      </span>
                    )}
                  </span>
                  <div className="col-span-2 -mb-1.5 flex items-center justify-end gap-1 md:col-span-1 md:-my-1.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={pending}
                      onClick={() => move(item, "up")}
                      aria-label={t.programEditor.moveUp(item.title)}
                      className={cn(iconButton, i === 0 && "invisible")}
                    >
                      <ArrowUp aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={pending}
                      onClick={() => move(item, "down")}
                      aria-label={t.programEditor.moveDown(item.title)}
                      className={cn(iconButton, i === items.length - 1 && "invisible")}
                    >
                      <ArrowDown aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setOpen(item.id)}
                      aria-label={t.programEditor.editItem(item.title)}
                      className="h-11 px-2 text-sm font-medium text-ink underline underline-offset-4 hover:bg-paper-sunk"
                    >
                      <Pencil aria-hidden />
                      {t.programEditor.edit}
                    </Button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <div className="border-t border-hairline">
        {open === "new" ? (
          <ProgramItemForm
            target={{ kind: "template", templateId }}
            itemId={null}
            initial={newItem}
            types={types}
            positions={positions}
            onDone={() => setOpen(null)}
          />
        ) : (
          <div className="px-2 py-1.5">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen("new")}
              className="h-11 text-[15px] font-medium text-ink hover:bg-paper-sunk"
            >
              <Plus aria-hidden />
              {t.programEditor.addItem}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
