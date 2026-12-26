import { Suspense } from "react";
import type { Metadata } from "next";
import { EmailPrefsForm } from "@/components/EmailPrefsForm";
import { PageHead, SectionTitle } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { MyPhoneForm } from "@/components/MyPhoneForm";
import { PhotoInput } from "@/components/PhotoInput";
import { PublicAuthorForm } from "@/components/PublicAuthorForm";
import { ThemeChoice } from "@/components/ThemeControls";
import { Button } from "@/components/ui/button";
import { getAccess, requirePerson } from "@/lib/auth";
import { parseEmailPrefs } from "@/lib/domain/notifications";
import { loadMyMinistries } from "@/lib/queries/my-ministries";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.profile.title} · ${t.app.name}` };

const { profile } = t;

// Meu perfil: my photo and phone, the only things a person changes about
// themself; the email is the login (the secretary changes it); where I
// serve; the theme; which emails I get; whether my name signs public texts. Emails link to #notificacoes.
export default function ProfilePage() {
  return (
    <>
      <PageHead title={profile.title}>
        <form action={signOut}>
          <Button type="submit" variant="outline">
            {t.auth.signOut}
          </Button>
        </form>
      </PageHead>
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
    supabase.from("people").select("phone, email, email_prefs, public_author_at").eq("id", person.id).single(),
    loadMyMinistries(person),
    getAccess(),
  ]);
  if (error) throw new Error(`Profile: ${error.message}`);

  return (
    <div className="grid items-start gap-x-20 gap-y-12 lg:grid-cols-2">
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-3">
          <PhotoInput personId={person.id} name={person.name} photoPath={person.photoPath} heading />
          {person.role !== "member" && (
            <p className="font-semibold text-soft">{t.people.roles[person.role]}</p>
          )}
        </div>
        <MyPhoneForm phone={me.phone} />
        <div>
          <p className="font-bold">{profile.email}</p>
          <p className="break-all">{me.email}</p>
          <p className="text-xs text-soft">{profile.emailHint}</p>
        </div>
        <section aria-labelledby="onde-sirvo">
          <SectionTitle id="onde-sirvo" className="pb-3">
            {profile.ministries}
          </SectionTitle>
          {ministries.length > 0 ? (
            <dl className="grid grid-cols-[minmax(110px,auto)_1fr] gap-x-6 gap-y-2.5">
              {ministries.map(({ ministry, isLeader, positions }) => (
                <div key={ministry.id} className="contents">
                  <dt className="text-soft">{ministry.name}</dt>
                  <dd className="font-bold">
                    {[isLeader ? t.home.leader : null, ...positions].filter(Boolean).join(", ") || "—"}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-soft">{profile.noMinistries}</p>
          )}
        </section>
      </div>

      <div className="flex flex-col gap-10">
        <section aria-labelledby="aparencia">
          <SectionTitle id="aparencia" className="pb-3">
            {t.theme.label}
          </SectionTitle>
          <ThemeChoice saved={person.theme} />
        </section>
        <section id="notificacoes" className="scroll-mt-20">
          <SectionTitle className="pb-3">{profile.notifications.title}</SectionTitle>
          {me.email ? (
            <EmailPrefsForm prefs={parseEmailPrefs(me.email_prefs)} leader={access.leads.length > 0} />
          ) : (
            <p className="text-soft">{profile.notifications.noEmail}</p>
          )}
        </section>
        <section aria-labelledby="canto-diario">
          <SectionTitle id="canto-diario" className="pb-3">
            {t.nav.diary}
          </SectionTitle>
          <PublicAuthorForm allowed={me.public_author_at !== null} />
        </section>
      </div>
    </div>
  );
}
