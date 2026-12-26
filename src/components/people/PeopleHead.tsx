import { PageHead, Segments } from "@/components/kit";
import type { Access } from "@/lib/domain/access";
import { t } from "@/i18n/pt-BR";

const { tabs, tabsLabel } = t.people;

/** Title, the three pages of Pessoas and a line that says what this one is for. */
export function PeopleHead({
  title,
  at,
  access,
  note,
  children,
}: {
  title: string;
  at: "people" | "teams" | "access";
  access: Access;
  note?: string;
  children?: React.ReactNode;
}) {
  return (
    <>
      <PageHead title={title} className="mb-5">
        {children}
      </PageHead>
      <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Segments
          label={tabsLabel}
          items={[
            { href: "/gestao/pessoas", label: tabs.people, active: at === "people" },
            { href: "/gestao/pessoas/ministerios", label: tabs.teams, active: at === "teams" },
            ...(access.canManage
              ? [{ href: "/gestao/pessoas/acessos", label: tabs.access, active: at === "access" }]
              : []),
          ]}
        />
        {note && <p className="max-w-prose text-soft">{note}</p>}
      </div>
    </>
  );
}
