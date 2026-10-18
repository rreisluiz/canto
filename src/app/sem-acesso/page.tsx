import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { signOut } from "@/app/auth/actions";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.auth.noAccessTitle} · ${t.app.name}` };

// Logged in, but the login's email doesn't match any person yet.
export default function NoAccessPage() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto w-full max-w-[640px] flex-1 px-4 py-6">
        <section className="flex flex-col gap-3 rounded-[12px] border border-hairline bg-paper p-4">
          <h1 className="font-display text-[22px] leading-7 font-medium">{t.auth.noAccessTitle}</h1>
          <p className="text-[15px] leading-[22px]">{t.auth.noAccess}</p>
          <Suspense fallback={null}>
            <SignedInAs />
          </Suspense>
        </section>
      </main>
    </>
  );
}

async function SignedInAs() {
  const user = await getCurrentUser();
  if (user.kind === "signed-out") redirect("/entrar");
  if (user.kind === "person") redirect("/");

  return (
    <>
      {user.email && (
        <p className="text-sm text-stone">
          {t.auth.signedInAs} <span className="font-medium text-ink">{user.email}</span>
        </p>
      )}
      <form action={signOut}>
        <Button type="submit" variant="outline" className="h-11 bg-paper text-[15px] shadow-none">
          {t.auth.signOut}
        </Button>
      </form>
    </>
  );
}
