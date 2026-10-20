import { Megaphone } from "lucide-react";
import { Disclosure } from "@/components/Disclosure";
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
    <section
      aria-labelledby="lembretes"
      className="flex flex-col rounded-[12px] border border-hairline bg-paper"
    >
      <header className="flex flex-col gap-0.5 px-4 pt-3 pb-2">
        <h2 id="lembretes" className="flex items-center gap-2 font-display text-lg leading-6 font-medium">
          <Megaphone aria-hidden className="size-4 shrink-0 text-stone" />
          {t.reminders.title}
        </h2>
        <p className="text-[13px] leading-[18px] text-stone">{t.reminders.hint}</p>
      </header>
      <ul className="stagger">
        {reminders.map((reminder) => (
          <li key={reminder.id} className="border-t border-hairline">
            <Disclosure
              triggerClassName="px-4 py-1.5"
              contentClassName="px-4 pb-3"
              summary={<span className="text-[15px] leading-[22px] font-medium">{reminder.title}</span>}
            >
              {reminder.body.trim() && (
                <div
                  className="markdown-lite text-sm leading-5"
                  // Safe: renderMarkdownLite escapes everything typed.
                  dangerouslySetInnerHTML={{ __html: renderMarkdownLite(reminder.body) }}
                />
              )}
            </Disclosure>
          </li>
        ))}
      </ul>
    </section>
  );
}
