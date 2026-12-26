import { RestrictedNotice } from "@/components/RestrictedNotice";
import { getAccess } from "@/lib/auth";
import { hasGrant, type AccessArea } from "@/lib/domain/access";
import { t } from "@/i18n/pt-BR";

/**
 * A Gestão page's check: leaders and admins, or who was given this area.
 * Others read why, never a redirect; `children` render only when allowed,
 * so their loaders don't run for anyone else. RLS still guards the data.
 */
export async function ManageGate({
  area,
  children,
}: {
  area: AccessArea | readonly AccessArea[];
  children: React.ReactNode;
}) {
  const access = await getAccess();
  const areas = typeof area === "string" ? [area] : area;
  const given = areas.some((one) => hasGrant(access.grants, one, "view"));
  if (!access.canManage && !given) return <RestrictedNotice title={t.gestao.restrictedLeaders} />;
  return children;
}
