import { redirect } from 'next/navigation';
import { ForgotPasswordView } from '@/components/features/AuthForms';
import { getCurrentSession } from '@/lib/auth';
import { getSiteSettings, getSpkData } from '@/lib/db';
import { isManagerRole } from '@/lib/rbac';

export const dynamic = 'force-dynamic';

export default async function ForgotPasswordPage() {
  const session = await getCurrentSession();
  if (session) {
    redirect(isManagerRole(session.user.role) ? '/admin' : '/');
  }
  const [settings, spk] = await Promise.all([getSiteSettings(), getSpkData()]);
  return <ForgotPasswordView settings={settings} kurs={spk.assumptions.kurs} />;
}
