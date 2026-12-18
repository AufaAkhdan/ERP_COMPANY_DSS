import { AdminPeriodsClient } from '@/components/features/AdminPeriodsClient';
import { requirePageSession } from '@/lib/auth';
import { listPeriodSummaries } from '@/lib/db';
import { resolvePeriodContext } from '@/lib/period';

export const dynamic = 'force-dynamic';

export default async function AdminPeriodsPage() {
  await requirePageSession({
    permission: 'periods:manage',
    loginPath: '/admin/login',
  });

  const [periods, ctx] = await Promise.all([listPeriodSummaries(), resolvePeriodContext()]);

  return (
    <AdminPeriodsClient
      periods={periods}
      selectedPeriodId={ctx.period.id}
    />
  );
}
