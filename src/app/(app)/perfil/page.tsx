import { Suspense } from "react";
import type { Metadata } from "next";
import { Lock, LogOut } from "lucide-react";
import { EmailPrefsForm } from "@/components/EmailPrefsForm";
import { Loading } from "@/components/Loading";
import { MyPhoneForm } from "@/components/MyPhoneForm";
import { PhotoInput } from "@/components/PhotoInput";
import { ThemeChoice } from "@/components/ThemeControls";
import { MyMinistries } from "@/components/Welcome";
import { Button } from "@/components/ui/button";
import { getAccess, requirePerson } from "@/lib/auth";
import { parseEmailPrefs } from "@/lib/domain/notifications";
import { loadMyMinistries } from "@/lib/queries/my-ministries";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.profile.title} · ${t.app.name}` };

const { profile } = t;
const sectionTitle = "font-display text-lg leading-6 font-medium";

// Meu perfil (developer, 2026-10-19): my photo and phone, the only things a
// person changes about themself; the email is the login (the secretary
// changes it); Notificações (Slice 6: which emails I get); my ministries;
// Sair. Opened from my name in the header; emails link to #notificacoes.
export default function ProfilePage() {
  return (
    <>
      <h1 className="font-display text-[32px] leading-[38px] font-medium">{profile.title}</h1>
      <Suspense fallback={<Loading />}>
        <Profile />
      </Suspense>
    </>
  );
}

async function Profile() {
  const person = await requirePerson();
  const supabase = await createClient();
  // RLS: my own row.
  const [{ data: me, error }, ministries, access] = await Promise.all([
    supabase.from("people").select("phone, email, email_prefs").eq("id", person.id).single(),
    loadMyMinistries(person),
    getAccess(),
  ]);
  if (error) throw new Error(`Profile: ${error.message}`);

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[7fr_5fr]">
      <section className="flex flex-col gap-5 rounded-[12px] border border-hairline bg-paper p-4">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-[22px] leading-7 font-medium">{person.name}</h2>
            {person.role !== "member" && (
              <span className="inline-flex items-center rounded-[6px] bg-paper-sunk px-2 py-0.5 text-xs leading-4 font-medium text-ink">
                {t.people.roles[person.role]}
              </span>
            )}
          </div>
          <PhotoInput personId={person.id} name={person.name} photoPath={person.photoPath} />
        </div>

        <div className="flex flex-col gap-4 border-t border-hairline pt-4">
          <h2 className={sectionTitle}>{profile.contacts}</h2>
          <MyPhoneForm phone={me.phone} />
          <div className="flex flex-col gap-1">
            <p className="text-sm leading-5 font-medium">{profile.email}</p>
            <p className="text-[15px] leading-[22px] break-all">{me.email}</p>
            <p className="flex items-center gap-1.5 text-xs leading-4 text-stone">
              <Lock aria-hidden className="size-3.5 shrink-0" />
              {profile.emailHint}
            </p>
          </div>
        </div>

        <div
          id="notificacoes"
          className="flex scroll-mt-20 flex-col gap-2 border-t border-hairline pt-4"
        >
          <h2 className={sectionTitle}>{profile.notifications.title}</h2>
          <p className="text-sm leading-5 text-stone">
            {me.email ? profile.notifications.intro(me.email) : profile.notifications.noEmail}
          </p>
          {me.email && (
            <EmailPrefsForm
              prefs={parseEmailPrefs(me.email_prefs)}
              leader={access.leads.length > 0}
            />
          )}
        </div>
      </section>

      <div className="flex flex-col gap-5">
        <section className="flex flex-col gap-3 rounded-[12px] border border-hairline bg-paper p-4">
          <h2 className={sectionTitle}>{t.theme.label}</h2>
          <ThemeChoice saved={person.theme} />
        </section>
        <section className="flex flex-col gap-3">
          <h2 className={sectionTitle}>{profile.ministries}</h2>
          {ministries.length > 0 ? (
            <MyMinistries ministries={ministries} awaiting={0} />
          ) : (
            <p className="text-[15px] leading-[22px] text-stone">{profile.noMinistries}</p>
          )}
        </section>
        <form action={signOut}>
          <Button
            type="submit"
            variant="outline"
            className="h-11 border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk"
          >
            <LogOut aria-hidden />
            {t.auth.signOut}
          </Button>
        </form>
      </div>
    </div>
  );
}
