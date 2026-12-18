import { NextResponse, type NextRequest } from 'next/server';
import { requireApiSession } from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import { createEvaluationPeriod, listPeriodSummaries } from '@/lib/db';
import { PERIOD_COOKIE_NAME, resolvePeriodContext } from '@/lib/period';
import { assertSameOrigin, getClientIp, validatePeriodPayload } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireApiSession('spk:read');
  if (!auth.ok) return auth.response;

  const [summaries, ctx] = await Promise.all([listPeriodSummaries(), resolvePeriodContext()]);
  return NextResponse.json({
    periods: summaries,
    activePeriodId: ctx.activePeriod.id,
    selectedPeriodId: ctx.period.id,
  });
}

export async function POST(request: NextRequest) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: 'Asal permintaan tidak diizinkan.' }, { status: 403 });
  }
  const auth = await requireApiSession('periods:manage');
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Format payload JSON tidak valid.' }, { status: 400 });
  }

  const validated = validatePeriodPayload(body);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }
  const d = validated.data;

  let newId = 0;
  try {
    newId = await createEvaluationPeriod({
      code: d.code,
      name: d.name,
      startDate: d.startDate,
      endDate: d.endDate,
      status: d.status,
      notes: d.notes,
      seedSource: d.seedSource,
      actorUserId: auth.session.user.id,
      actorName: auth.session.user.fullName,
    });
  } catch (err: unknown) {
    if (err && typeof err === 'object' && 'code' in err && err.code === 'ER_DUP_ENTRY') {
      return NextResponse.json({ error: `Kode periode ${d.code} sudah digunakan.` }, { status: 409 });
    }
    throw err;
  }

  await logActivity({
    userId: auth.session.user.id,
    actorName: auth.session.user.fullName,
    actorRole: auth.session.user.role,
    action: 'PERIOD_CREATE',
    entityType: 'period',
    entityId: newId,
    summary: `Membuat periode ${d.code} (${d.name}, status ${d.status}, sumber ${d.seedSource})`,
    metadata: { code: d.code, status: d.status, seedSource: d.seedSource },
    ipAddress: getClientIp(request),
  });

  const response = NextResponse.json({ ok: true, id: newId }, { status: 201 });
  if (d.status === 'active') {
    response.cookies.set(PERIOD_COOKIE_NAME, String(newId), {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  return response;
}
