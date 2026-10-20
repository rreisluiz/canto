import { RestrictedNotice } from "@/components/RestrictedNotice";
import { getAccess } from "@/lib/auth";
import { t } from "@/i18n/pt-BR";

/**
 * The Configurações pages' check: leaders who aren't admin see "Área
 * restrita à administração", everyone else "… às lideranças" (never a
 * redirect). `children` render only for the admin, so their loaders don't
 * run for anyone else.
 */
export async function AdminGate({ children }: { children: React.ReactNode }) {
  const access = await getAccess();
  if (!access.canManage) return <RestrictedNotice title={t.gestao.restrictedLeaders} />;
  if (!access.isAdmin) return <RestrictedNotice title={t.gestao.restrictedAdmin} />;
  return children;
}
