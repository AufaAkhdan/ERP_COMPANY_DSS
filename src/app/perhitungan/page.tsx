import { AppShell } from '@/components/ui/AppShell';
import { CalculationClient } from '@/components/features/CalculationClient';
import { requirePageSession } from '@/lib/auth';
import { getSelectedSpkContext } from '@/lib/period';
import { computeSmart } from '@/lib/smart-engine';

export const dynamic = 'force-dynamic';

export default async function CalculationPage({
  searchParams,
}: {
  searchParams: Promise<{ tahap?: string }>;
}) {
  const session = await requirePageSession();
  const [{ tahap }, { alternatives, criteria, assumptions }] = await Promise.all([
    searchParams,
    getSelectedSpkContext(),
  ]);

  const stage =
    tahap === 'utility' || tahap === 'ranking' ? tahap : 'matriks';
  const smart = computeSmart(alternatives, criteria, assumptions);

  return (
    <AppShell user={session.user}>
      <CalculationClient smart={smart} stage={stage} />
    </AppShell>
  );
}
