import Link from "next/link";
import { LogOut } from "lucide-react";
import { getAccess, getCurrentUser } from "@/lib/auth";
import { firstName } from "@/lib/domain/people";
import { signOut } from "@/app/auth/actions";
import { t } from "@/i18n/pt-BR";

const headerButton =
  "inline-flex min-h-11 items-center gap-1.5 rounded-[8px] px-3 text-sm font-medium hover:bg-on-chrome/10 focus-visible:outline-2 focus-visible:outline-brass";

/**
 * Right side of the header: "Gestão" (leaders and admin), first name and
 * "Sair". Nothing when signed out.
 */
export async function UserMenu() {
  const user = await getCurrentUser();
  if (user.kind === "signed-out") return null;
  // Only for a person: getAccess() would send a login without one away.
  const canManage = user.kind === "person" && (await getAccess()).canManage;

  return (
    <div className="ml-auto flex items-center gap-1">
      {canManage && (
        <Link href="/gestao" className={headerButton}>
          {t.gestao.title}
        </Link>
      )}
      {user.kind === "person" && (
        <span className="text-sm font-medium">{firstName(user.person.name)}</span>
      )}
      <form action={signOut}>
        <button type="submit" className={headerButton}>
          <LogOut aria-hidden className="size-4" />
          {t.auth.signOut}
        </button>
      </form>
    </div>
  );
}
