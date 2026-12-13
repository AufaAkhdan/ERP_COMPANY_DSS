import { AppShell } from '@/components/ui/AppShell';
import { AccountClient } from '@/components/features/AccountClient';
import { listUserSessions, requirePageSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function AccountPage() {
  const session = await requirePageSession();
  const sessions = await listUserSessions(session.user.id, session.sessionId);

  return (
    <AppShell user={session.user}>
      <AccountClient user={session.user} sessions={sessions} />
    </AppShell>
  );
}
