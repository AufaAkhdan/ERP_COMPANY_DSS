import { AppShell } from '@/components/ui/AppShell';
import { DashboardClient } from '@/components/features/DashboardClient';
import { requirePageSession } from '@/lib/auth';
import { getSpkData } from '@/lib/db';
import { hasPermission } from '@/lib/rbac';
import { computeSensitivity, computeSmart } from '@/lib/smart-engine';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const session = await requirePageSession();
  const { alternatives, criteria, assumptions } = await getSpkData();
  const smart = computeSmart(alternatives, criteria, assumptions);
  const sensitivity = computeSensitivity(alternatives, criteria, assumptions);

  return (
    <AppShell user={session.user}>
      <DashboardClient
        smart={smart}
        sensitivity={sensitivity}
        canWrite={hasPermission(session.user.role, 'spk:write')}
      />
    </AppShell>
  );
}
