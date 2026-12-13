import { AdminContentClient } from '@/components/features/AdminContentClient';
import { requirePageSession } from '@/lib/auth';
import { getSpkData } from '@/lib/db';
import { hasPermission } from '@/lib/rbac';

export const dynamic = 'force-dynamic';

export default async function AdminContentPage() {
  const session = await requirePageSession({
    permission: 'admin:access',
    loginPath: '/admin/login',
  });
  const spk = await getSpkData();

  return (
    <AdminContentClient
      altCount={spk.alternatives.length}
      critCount={spk.criteria.length}
      usersCount={spk.assumptions.users}
      kurs={spk.assumptions.kurs}
      minReviews={spk.assumptions.minReviews}
      canReset={hasPermission(session.user.role, 'dataset:reset')}
    />
  );
}
