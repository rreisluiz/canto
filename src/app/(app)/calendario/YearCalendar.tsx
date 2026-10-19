import Form from "next/form";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PrintButton } from "@/components/PrintButton";
import { Button } from "@/components/ui/button";
import { YearView } from "@/components/YearView";
import type { Access } from "@/lib/domain/access";
import { NO_YEAR_FILTERS, yearAgenda, type YearFilters } from "@/lib/domain/year";
import { loadYear, type YearViewEvent } from "@/lib/queries/year";
import { t } from "@/i18n/pt-BR";

const secondaryLink =
  "h-11 border border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-brass";
const control =
  "min-h-11 w-full rounded-[8px] border border-hairline bg-paper px-3 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-brass";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Params = Record<string, string | string[] | undefined>;

const uuidParam = (value: string | string[] | undefined) =>
  typeof value === "string" && UUID.test(value) ? value : null;

/**
 * "Ano" (`?vista=ano&ano=2027`, Step 3.8): the whole year for everyone, with
 * the usual visibility ("Reservado" for private events). Leaders and admin
 * also filter (`categoria`, `ministerio`, `semCelebracoes=1`), see each
 * celebration's state, open events' Programação and add an event on a day.
 * "Imprimir ano" prints it on two A4 pages, landscape.
 */
export async function YearCalendar({
  access,
  params,
  today,
}: {
  access: Access;
  params: Params;
  today: string;
}) {
  const thisYear = Number(today.slice(0, 4));
  const asked = typeof params.ano === "string" && /^\d{4}$/.test(params.ano) ? Number(params.ano) : null;
  const year = asked && asked >= 2000 && asked <= thisYear + 5 ? asked : thisYear;
  const filters: YearFilters = access.canManage
    ? {
        categoryId: uuidParam(params.categoria),
        ministryId: uuidParam(params.ministerio),
        hideCelebrations: params.semCelebracoes === "1",
      }
    : NO_YEAR_FILTERS;
  const filtered = filters.categoryId !== null || filters.ministryId !== null || filters.hideCelebrations;

  const data = await loadYear(year);
  const months = yearAgenda(data.events, data.slots, year, filters);

  const yearHref = (target: number) => {
    const query = new URLSearchParams({ vista: "ano", ano: String(target) });
    if (filters.categoryId) query.set("categoria", filters.categoryId);
    if (filters.ministryId) query.set("ministerio", filters.ministryId);
    if (filters.hideCelebrations) query.set("semCelebracoes", "1");
    return `/calendario?${query.toString()}`;
  };
  // A celebration opens its page; leaders open other events' Programação.
  const hrefFor = (event: YearViewEvent) =>
    event.isWorship
      ? `/celebracoes/${event.id}`
      : access.canManage
        ? `/gestao/programacao/${event.id}`
        : undefined;

  return (
    <section aria-labelledby="ano" className="flex flex-col gap-4">
      <div className="no-print flex flex-wrap items-center gap-2">
        <h2 id="ano" className="tabular grow font-display text-[22px] leading-7 font-medium">
          {year}
        </h2>
        <nav aria-label={t.year.yearLabel} className="flex gap-1">
          <Button asChild variant="outline" className={`${secondaryLink} w-11 px-0`}>
            <Link href={yearHref(year - 1)} aria-label={t.year.previous}>
              <ChevronLeft aria-hidden />
            </Link>
          </Button>
          <Button asChild variant="outline" className={secondaryLink}>
            <Link href={yearHref(thisYear)}>{t.calendar.today}</Link>
          </Button>
          <Button asChild variant="outline" className={`${secondaryLink} w-11 px-0`}>
            <Link href={yearHref(year + 1)} aria-label={t.year.next}>
              <ChevronRight aria-hidden />
            </Link>
          </Button>
        </nav>
        <PrintButton label={t.year.print} />
      </div>

      {access.canManage && (
        <Form
          action="/calendario"
          aria-label={t.year.filters}
          className="no-print grid gap-3 rounded-[12px] border border-hairline bg-paper p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto] lg:items-end"
        >
          <input type="hidden" name="vista" value="ano" />
          <input type="hidden" name="ano" value={year} />
          <label className="flex flex-col gap-1.5 text-sm leading-5 font-medium">
            {t.year.category}
            <select name="categoria" defaultValue={filters.categoryId ?? ""} className={control}>
              <option value="">{t.year.allCategories}</option>
              {data.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm leading-5 font-medium">
            {t.year.ministry}
            <select name="ministerio" defaultValue={filters.ministryId ?? ""} className={control}>
              <option value="">{t.year.allMinistries}</option>
              {data.ministries.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-h-11 items-center gap-3 text-[15px]">
            <input
              type="checkbox"
              name="semCelebracoes"
              value="1"
              defaultChecked={filters.hideCelebrations}
              className="size-5 accent-[var(--ink)]"
            />
            {t.year.hideCelebrations}
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="outline" className={`${secondaryLink} font-semibold`}>
              {t.year.filter}
            </Button>
            {filtered && (
              <Link
                href={`/calendario?vista=ano&ano=${year}`}
                className="inline-flex min-h-11 items-center px-1 text-sm font-medium text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-brass"
              >
                {t.year.clear}
              </Link>
            )}
          </div>
          {(filters.categoryId || filters.ministryId) && (
            <p className="text-sm leading-5 text-stone sm:col-span-2 lg:col-span-4">
              {t.year.filtered}
            </p>
          )}
        </Form>
      )}

      <YearView
        year={year}
        months={months}
        today={today}
        showState={access.canManage}
        hrefFor={hrefFor}
        newEventHref={access.canManage ? (day) => `/calendario/novo?data=${day}` : null}
      />
    </section>
  );
}
