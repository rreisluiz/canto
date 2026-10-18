import { LogOut } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { firstName } from "@/lib/domain/people";
import { signOut } from "@/app/auth/actions";
import { t } from "@/i18n/pt-BR";

/** Right side of the header: first name + "Sair". Nothing when signed out. */
export async function UserMenu() {
  const user = await getCurrentUser();
  if (user.kind === "signed-out") return null;

  return (
    <div className="ml-auto flex items-center gap-1">
      {user.kind === "person" && (
        <span className="text-sm font-medium">{firstName(user.person.name)}</span>
      )}
      <form action={signOut}>
        <button
          type="submit"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-[8px] px-3 text-sm font-medium hover:bg-on-chrome/10 focus-visible:outline-2 focus-visible:outline-brass"
        >
          <LogOut aria-hidden className="size-4" />
          {t.auth.signOut}
        </button>
      </form>
    </div>
  );
}
