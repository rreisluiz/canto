import Link from "next/link";
import { LogOut } from "lucide-react";
import { PersonAvatar } from "@/components/PersonName";
import { ThemeButton, ThemeSync } from "@/components/ThemeControls";
import { getCurrentUser } from "@/lib/auth";
import { firstName } from "@/lib/domain/people";
import { signOut } from "@/app/auth/actions";
import { t } from "@/i18n/pt-BR";

/**
 * Right side of the header: the theme button (and the theme saved on me
 * brought to this device), my photo and first name, a link to Meu perfil,
 * then "Sair". Nothing when signed out.
 */
export async function UserMenu() {
  const user = await getCurrentUser();
  if (user.kind === "signed-out") return null;

  return (
    <div className="ml-auto flex items-center gap-1">
      {user.kind === "person" && (
        <>
          <ThemeSync saved={user.person.theme} />
          <ThemeButton saved={user.person.theme} />
        </>
      )}
      {user.kind === "person" && (
        <Link
          href="/perfil"
          aria-label={`${t.profile.link}: ${user.person.name}`}
          className="inline-flex min-h-11 items-center gap-2 rounded-[8px] px-2 text-sm font-medium hover:bg-on-chrome/10 focus-visible:outline-2 focus-visible:outline-brass"
        >
          <PersonAvatar
            name={user.person.name}
            photoPath={user.person.photoPath}
            size="sm"
            className="ring-1 ring-on-chrome/40"
          />
          <span className="max-w-28 truncate">{firstName(user.person.name)}</span>
        </Link>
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
