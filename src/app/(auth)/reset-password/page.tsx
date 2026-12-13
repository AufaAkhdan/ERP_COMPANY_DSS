import { redirect } from 'next/navigation';
import { ResetPasswordView } from '@/components/features/AuthForms';
import { getCurrentSession } from '@/lib/auth';
import { getSiteSettings, getSpkData } from '@/lib/db';
import { isManagerRole } from '@/lib/rbac';

export const dynamic = 'force-dynamic';

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const session = await getCurrentSession();
  if (session) {
    redirect(isManagerRole(session.user.role) ? '/admin' : '/');
  }
  const [{ token }, settings, spk] = await Promise.all([
    searchParams,
    getSiteSettings(),
    getSpkData(),
  ]);
  return <ResetPasswordView initialToken={token || ''} settings={settings} kurs={spk.assumptions.kurs} />;
}
