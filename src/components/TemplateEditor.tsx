"use client";

import { useOptimistic, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Lock, Music, Pencil, Pin, Plus, TriangleAlert, UserRound, UsersRound } from "lucide-react";
import { DragList, moved } from "@/components/DragList";
import { Empty, ErrorText, Mark } from "@/components/kit";
import { RowMenu } from "@/components/RowMenu";
import { TemplateItemPanel, type TemplateItemValues } from "@/components/settings/TemplateItemPanel";
import { Button } from "@/components/ui/button";
import { orderTemplate } from "@/lib/actions/template";
import { reorderTemplate, templateItemTimes } from "@/lib/domain/template";
import type { TemplateItem } from "@/lib/domain/types";
import type { PositionGroup } from "@/lib/queries/programacao";
import { t } from "@/i18n/pt-BR";

type Item = TemplateItem & { id: string };

/**
 * A model's program, edited like a Saturday's: drag to reorder (the times
 * follow, fixed ones stay), a click opens the item. Instead of people and
 * songs, each item shows what it needs.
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
  items: Item[];
  types: { id: string; name: string }[];
  positions: PositionGroup[];
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(items);
  const typeNames = new Map(types.map((type) => [type.id, type.name]));
  const positionNames = new Map(
    positions.flatMap((g) => g.positions.map((p) => [p.id, `${g.ministry}, ${p.name}`] as const)),
  );

  const move = (id: string, to: number) => {
    const order = moved(shown.map((item) => item.id), id, to);
    const times = reorderTemplate(shown, order);
    startTransition(async () => {
      setShown(times.flatMap((time) => {
        const item = shown.find((one) => one.id === time.id);
        return item ? [{ ...item, ...time }] : [];
      }));
      const answer = await orderTemplate({ templateId, order });
      setError(answer.status === "error" ? answer.message : null);
    });
  };

  const last = items.at(-1);
  const editing = items.find((item) => item.id === open);
  const valuesOf = (item: Item): TemplateItemValues => ({
    ...templateItemTimes(startTime, item),
    title: item.title,
    description: item.description ?? "",
    typeId: item.typeId,
    visibility: item.visibility === "ministry" ? "team" : item.visibility,
    neededPositionId: item.neededPositionId,
    needsSong: item.needsSong,
    fixedTime: item.fixedTime ?? false,
  });

  return (
    <div>
      {error && (
        <div className="mb-3">
          <ErrorText>{error}</ErrorText>
        </div>
      )}
      {shown.length === 0 && <Empty>{t.template.empty}</Empty>}
      <DragList
        items={shown}
        nameOf={(item) => item.title}
        onMove={move}
        className="border-b border-line"
        rowClassName="border-t border-line"
        render={(item, handle, i) => {
          const times = templateItemTimes(startTime, item);
          const outOfOrder = i > 0 && item.offsetMinutes < shown[i - 1].offsetMinutes;
          return (
            <div className="grid grid-cols-[32px_56px_minmax(0,1fr)_44px] items-start gap-x-2 py-2">
              {handle}
              <b className="tabular pt-2">{times.start}</b>
              <div className="min-w-0 pt-2 pb-1">
                <button
                  type="button"
                  onClick={() => setOpen(item.id)}
                  className="text-left font-extrabold hover:underline focus-visible:outline-3 focus-visible:outline-gold"
                >
                  {item.title}
                </button>
                <p className="text-sm text-soft">
                  {[
                    item.typeId ? typeNames.get(item.typeId) : null,
                    times.end && t.board.until(times.end),
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </p>
                {item.description && <p>{item.description}</p>}
                <span className="flex flex-wrap gap-x-4 gap-y-1">
                  {item.visibility === "team" && (
                    <Mark tone="soft" icon={Lock}>
                      {t.saturday.onlyTeam}
                    </Mark>
                  )}
                  {item.visibility === "members" && (
                    <Mark tone="soft" icon={UsersRound}>
                      {t.visibility.members}
                    </Mark>
                  )}
                  {item.fixedTime && (
                    <Mark tone="soft" icon={Pin}>
                      {t.board.form.fixed}
                    </Mark>
                  )}
                  {item.neededPositionId && (
                    <Mark tone="soft" icon={UserRound}>
                      {positionNames.get(item.neededPositionId)}
                    </Mark>
                  )}
                  {item.needsSong && (
                    <Mark tone="soft" icon={Music}>
                      {t.template.needsSong}
                    </Mark>
                  )}
                  {outOfOrder && (
                    <Mark tone="warn" icon={TriangleAlert}>
                      {t.board.outOfOrder}
                    </Mark>
                  )}
                </span>
              </div>
              <RowMenu
                of={item.title}
                actions={[
                  { label: t.board.editItem, icon: Pencil, onSelect: () => setOpen(item.id) },
                  i > 0 && { label: t.kit.moveUp, icon: ArrowUp, onSelect: () => move(item.id, i - 1) },
                  i < shown.length - 1 && {
                    label: t.kit.moveDown,
                    icon: ArrowDown,
                    onSelect: () => move(item.id, i + 1),
                  },
                ]}
              />
            </div>
          );
        }}
      />
      <Button type="button" variant="outline" className="mt-5" onClick={() => setOpen("new")}>
        <Plus aria-hidden />
        {t.board.addItem}
      </Button>
      {(open === "new" || editing) && (
        <TemplateItemPanel
          key={open}
          templateId={templateId}
          itemId={editing?.id ?? null}
          initial={
            editing
              ? valuesOf(editing)
              : {
                  start: last ? templateItemTimes(startTime, last).start : startTime,
                  end: "",
                  title: "",
                  description: "",
                  typeId: null,
                  visibility: "public",
                  neededPositionId: null,
                  needsSong: false,
                  fixedTime: false,
                }
          }
          types={types}
          positions={positions}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}
