import { Disclosure } from "@/components/Disclosure";
import { Rows, SectionTitle } from "@/components/kit";
import { renderMarkdownLite } from "@/lib/domain/markdown";
import { t } from "@/i18n/pt-BR";

/**
 * "Lembretes gerais" in Minhas escalas (Step 7.6): the admin's reminders
 * for everyone who serves, next to each ministry's Orientações. Each one is
 * an accordion (its title opens its text). Nothing when there are none.
 */
export function GeneralReminders({
  reminders,
}: {
  reminders: readonly { id: string; title: string; body: string }[];
}) {
  if (reminders.length === 0) return null;
  return (
    <section aria-labelledby="lembretes">
      <SectionTitle id="lembretes">{t.reminders.title}</SectionTitle>
      <p className="mt-1.5 mb-4 text-soft">{t.reminders.hint}</p>
      <Rows>
        {reminders.map((reminder) => (
          <li key={reminder.id}>
            <Disclosure
              triggerClassName="py-2"
              contentClassName="pb-4"
              summary={<span className="font-bold">{reminder.title}</span>}
            >
              {reminder.body.trim() && (
                <div
                  className="markdown-lite text-sm"
                  // Safe: renderMarkdownLite escapes everything typed.
                  dangerouslySetInnerHTML={{ __html: renderMarkdownLite(reminder.body) }}
                />
              )}
            </Disclosure>
          </li>
        ))}
      </Rows>
    </section>
  );
}
