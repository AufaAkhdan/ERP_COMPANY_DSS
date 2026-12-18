import { AppShell } from '@/components/ui/AppShell';
import { DashboardClient } from '@/components/features/DashboardClient';
import { requirePageSession } from '@/lib/auth';
import { getSelectedSpkContext } from '@/lib/period';
import { hasPermission } from '@/lib/rbac';
import { computeSensitivity, computeSmart } from '@/lib/smart-engine';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const session = await requirePageSession();
  const { period, isReadOnly, alternatives, criteria, assumptions } = await getSelectedSpkContext();
  const smart = computeSmart(alternatives, criteria, assumptions);
  const sensitivity = computeSensitivity(alternatives, criteria, assumptions);

  return (
    <AppShell user={session.user}>
      <DashboardClient
        period={period}
        smart={smart}
        sensitivity={sensitivity}
        canWrite={hasPermission(session.user.role, 'spk:write') && !isReadOnly}
      />
    </AppShell>
  );
}
