import { AppShell } from '@/components/ui/AppShell';
import { AlternativesClient } from '@/components/features/AlternativesClient';
import { requirePageSession } from '@/lib/auth';
import { getSpkData } from '@/lib/db';
import { hasPermission } from '@/lib/rbac';
import { computeSmart } from '@/lib/smart-engine';

export const dynamic = 'force-dynamic';

export default async function AlternativesPage() {
  const session = await requirePageSession();
  const { alternatives, criteria, assumptions } = await getSpkData();
  const smart = computeSmart(alternatives, criteria, assumptions);

  return (
    <AppShell user={session.user}>
      <AlternativesClient
        smart={smart}
        canWrite={hasPermission(session.user.role, 'spk:write')}
      />
    </AppShell>
  );
}
