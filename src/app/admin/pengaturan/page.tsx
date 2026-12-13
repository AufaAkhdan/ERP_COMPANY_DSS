import { AdminSettingsClient } from '@/components/features/AdminSettingsClient';
import { requirePageSession } from '@/lib/auth';
import { getSiteSettings } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function AdminSettingsPage() {
  await requirePageSession({
    permission: 'settings:write',
    loginPath: '/admin/login',
  });
  const settings = await getSiteSettings();
  return <AdminSettingsClient initial={settings} />;
}
