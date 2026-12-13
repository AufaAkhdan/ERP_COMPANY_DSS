import { AppShell } from '@/components/ui/AppShell';
import { AdminSubNav } from '@/components/ui/AdminSubNav';
import { requirePageSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requirePageSession({
    permission: 'admin:access',
    loginPath: '/admin/login',
  });

  return (
    <AppShell user={session.user}>
      <div className="flex flex-col lg:flex-row lg:items-start gap-6">
        <AdminSubNav role={session.user.role} />
        <div className="flex-1 min-w-0">{children}</div>
      </div>
    </AppShell>
  );
}
