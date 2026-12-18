import { AppShell } from '@/components/ui/AppShell';
import { CriteriaClient } from '@/components/features/CriteriaClient';
import { requirePageSession } from '@/lib/auth';
import { getSelectedSpkContext } from '@/lib/period';
import { hasPermission } from '@/lib/rbac';
import { computeSmart } from '@/lib/smart-engine';

export const dynamic = 'force-dynamic';

export default async function CriteriaPage() {
  const session = await requirePageSession();
  const { isReadOnly, alternatives, criteria, assumptions } = await getSelectedSpkContext();
  const smart = computeSmart(alternatives, criteria, assumptions);

  return (
    <AppShell user={session.user}>
      <CriteriaClient
        smart={smart}
        canWrite={hasPermission(session.user.role, 'spk:write') && !isReadOnly}
        canDeleteExtra={hasPermission(session.user.role, 'criteria:delete') && !isReadOnly}
      />
    </AppShell>
  );
}
