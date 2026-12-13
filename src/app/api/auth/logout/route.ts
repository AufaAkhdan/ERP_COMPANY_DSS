import { NextResponse, type NextRequest } from 'next/server';
import { clearSessionCookie, deleteSessionById, getCurrentSession } from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import { isManagerRole } from '@/lib/rbac';
import { assertSameOrigin, getClientIp } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: 'Asal permintaan tidak diizinkan.' }, { status: 403 });
  }

  const session = await getCurrentSession();
  let redirectTo = '/login';

  if (session) {
    redirectTo = isManagerRole(session.user.role) ? '/admin/login' : '/login';
    await deleteSessionById(session.sessionId);
    await logActivity({
      userId: session.user.id,
      actorName: session.user.fullName,
      actorRole: session.user.role,
      action: 'AUTH_LOGOUT',
      entityType: 'auth',
      entityId: session.user.id,
      summary: `Keluar dari sesi portal ${session.portal}`,
      ipAddress: getClientIp(request),
    });
  }

  const response = NextResponse.json({ ok: true, redirectTo });
  clearSessionCookie(response);
  return response;
}
