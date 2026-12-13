import { AppShell } from '@/components/ui/AppShell';
import { CalculationClient } from '@/components/features/CalculationClient';
import { requirePageSession } from '@/lib/auth';
import { getSpkData } from '@/lib/db';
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
    getSpkData(),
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
