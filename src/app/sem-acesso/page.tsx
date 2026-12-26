import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PlainPage } from "@/components/PlainPage";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { signOut } from "@/app/auth/actions";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.auth.noAccessTitle} · ${t.app.name}` };

// Logged in, but the login's email doesn't match any person yet.
export default function NoAccessPage() {
  return (
    <PlainPage line={t.auth.line}>
          <h1 className="text-title font-extrabold tracking-tight">{t.auth.noAccessTitle}</h1>
          <p className="text-base">{t.auth.noAccess}</p>
          <Suspense fallback={null}>
            <SignedInAs />
          </Suspense>
    </PlainPage>
  );
}

async function SignedInAs() {
  const user = await getCurrentUser();
  if (user.kind === "signed-out") redirect("/entrar");
  if (user.kind === "person") redirect("/");

  return (
    <>
      {user.email && (
        <p className="text-sm text-soft">
          {t.auth.signedInAs} <span className="font-medium text-ink">{user.email}</span>
        </p>
      )}
      <form action={signOut}>
        <Button type="submit" variant="outline">
          {t.auth.signOut}
        </Button>
      </form>
    </>
  );
}
