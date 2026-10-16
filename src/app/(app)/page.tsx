import { requirePerson } from "@/lib/auth";
import { t } from "@/i18n/pt-BR";

export default async function Home() {
  await requirePerson();

  return (
    <section className="rounded-lg border border-hairline bg-paper p-4">
      <h1 className="font-display text-[22px] font-medium leading-7">{t.home.title}</h1>
      <p className="mt-2 text-[15px] leading-[22px]">{t.home.intro}</p>
      <p className="mt-2 text-sm text-stone">{t.home.comingSoon}</p>
    </section>
  );
}
