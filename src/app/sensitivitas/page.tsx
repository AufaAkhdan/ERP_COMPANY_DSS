import { AppShell } from '@/components/ui/AppShell';
import { SensitivityClient } from '@/components/features/SensitivityClient';
import { requirePageSession } from '@/lib/auth';
import { getSelectedSpkContext } from '@/lib/period';
import { hasPermission } from '@/lib/rbac';
import { computeSensitivity, computeSmart } from '@/lib/smart-engine';

export const dynamic = 'force-dynamic';

export default async function SensitivityPage() {
  const session = await requirePageSession();
  const { isReadOnly, alternatives, criteria, assumptions } = await getSelectedSpkContext();
  const baseSmart = computeSmart(alternatives, criteria, assumptions);
  const report = computeSensitivity(alternatives, criteria, assumptions);

  return (
    <AppShell user={session.user}>
      <SensitivityClient
        alternatives={alternatives}
        criteria={criteria}
        assumptions={assumptions}
        baseSmart={baseSmart}
        report={report}
        canWrite={hasPermission(session.user.role, 'spk:write') && !isReadOnly}
      />
    </AppShell>
  );
}
