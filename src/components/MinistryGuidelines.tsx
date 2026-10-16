import { guidelineItems } from "@/lib/domain/ministries";
import { t } from "@/i18n/pt-BR";

type Ministry = { id: string; name: string; guidelines: string | null };

/**
 * "Orientações · Louvor": each ministry's guidelines as a collapsed
 * `<details>` (works with no JavaScript). Ministries without guidelines are
 * left out. Expects each ministry once.
 */
export function MinistryGuidelines({ ministries }: { ministries: readonly Ministry[] }) {
  const withItems = ministries
    .map((ministry) => ({ ministry, items: guidelineItems(ministry.guidelines) }))
    .filter(({ items }) => items.length > 0);

  return withItems.map(({ ministry, items }) => (
    <details key={ministry.id} className="text-sm leading-5">
      <summary className="flex min-h-11 cursor-pointer items-center font-medium focus-visible:outline-2 focus-visible:outline-brass">
        {t.myAssignment.guidelines(ministry.name)}
      </summary>
      <ul className="flex list-disc flex-col gap-1 pb-1 pl-5">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </details>
  ));
}
