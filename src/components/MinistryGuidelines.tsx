import { Disclosure } from "@/components/Disclosure";
import { guidelineItems } from "@/lib/domain/ministries";
import { t } from "@/i18n/pt-BR";

type Ministry = { id: string; name: string; guidelines: string | null };

/**
 * "Orientações · Louvor": each ministry's guidelines in a closed accordion
 * that slides open. Ministries without guidelines are left out. Expects each
 * ministry once.
 */
export function MinistryGuidelines({ ministries }: { ministries: readonly Ministry[] }) {
  const withItems = ministries
    .map((ministry) => ({ ministry, items: guidelineItems(ministry.guidelines) }))
    .filter(({ items }) => items.length > 0);

  return withItems.map(({ ministry, items }) => (
    <Disclosure
      key={ministry.id}
      className="text-sm leading-5"
      summary={t.myAssignment.guidelines(ministry.name)}
    >
      <ul className="flex list-disc flex-col gap-1 pb-1 pl-5">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </Disclosure>
  ));
}
