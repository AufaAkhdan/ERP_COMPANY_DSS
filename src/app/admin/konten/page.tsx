import { AdminContentClient } from '@/components/features/AdminContentClient';
import { requirePageSession } from '@/lib/auth';
import { getSelectedSpkContext } from '@/lib/period';
import { hasPermission } from '@/lib/rbac';

export const dynamic = 'force-dynamic';

export default async function AdminContentPage() {
  const session = await requirePageSession({
    permission: 'admin:access',
    loginPath: '/admin/login',
  });
  const spk = await getSelectedSpkContext();

  return (
    <AdminContentClient
      periodCode={spk.period.code}
      periodName={spk.period.name}
      isReadOnly={spk.isReadOnly}
      altCount={spk.alternatives.length}
      critCount={spk.criteria.length}
      usersCount={spk.assumptions.users}
      kurs={spk.assumptions.kurs}
      minReviews={spk.assumptions.minReviews}
      canReset={hasPermission(session.user.role, 'dataset:reset') && !spk.isReadOnly}
    />
  );
}
