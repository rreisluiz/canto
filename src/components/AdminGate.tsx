import { RestrictedNotice } from "@/components/RestrictedNotice";
import { getAccess } from "@/lib/auth";
import { canConfigure, type ConfigPart } from "@/lib/domain/access";
import { t } from "@/i18n/pt-BR";

/**
 * The Configurações pages' check: leaders who aren't admin see "Área
 * restrita à administração", everyone else "… às lideranças" (never a
 * redirect). `children` render only for the admin, so their loaders don't
 * run for anyone else. `part`: what this page configures; a part the
 * director doesn't have says so.
 */
export async function AdminGate({
  part,
  children,
}: {
  part: ConfigPart;
  children: React.ReactNode;
}) {
  const access = await getAccess();
  if (!access.canManage) return <RestrictedNotice title={t.gestao.restrictedLeaders} />;
  if (!access.isAdmin) return <RestrictedNotice title={t.gestao.restrictedAdmin} />;
  if (!canConfigure(access, part)) return <RestrictedNotice title={t.gestao.restrictedSystem} />;
  return children;
}
