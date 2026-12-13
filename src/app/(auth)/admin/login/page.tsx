import { redirect } from 'next/navigation';
import { LoginFormView } from '@/components/features/AuthForms';
import { getCurrentSession } from '@/lib/auth';
import { getSiteSettings, getSpkData } from '@/lib/db';
import { isManagerRole } from '@/lib/rbac';

export const dynamic = 'force-dynamic';

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const session = await getCurrentSession();
  if (session) {
    redirect(isManagerRole(session.user.role) ? '/admin' : '/');
  }
  const [{ next }, settings, spk] = await Promise.all([
    searchParams,
    getSiteSettings(),
    getSpkData(),
  ]);

  return <LoginFormView portal="admin" nextPath={next} settings={settings} kurs={spk.assumptions.kurs} />;
}
