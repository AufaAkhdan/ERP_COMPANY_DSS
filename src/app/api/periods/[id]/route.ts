import { NextResponse, type NextRequest } from 'next/server';
import { requireApiSession } from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import { deleteEvaluationPeriod, getPeriodById, updateEvaluationPeriod } from '@/lib/db';
import { PERIOD_COOKIE_NAME } from '@/lib/period';
import type { PeriodStatus } from '@/lib/types';
import { assertSameOrigin, getClientIp, validatePeriodPayload } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: 'Asal permintaan tidak diizinkan.' }, { status: 403 });
  }
  const auth = await requireApiSession('periods:manage');
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const periodId = Number(id);
  if (!Number.isInteger(periodId) || periodId <= 0) {
    return NextResponse.json({ error: 'ID periode tidak valid.' }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Format payload JSON tidak valid.' }, { status: 400 });
  }

  const existing = await getPeriodById(periodId);
  if (!existing) {
    return NextResponse.json({ error: 'Periode evaluasi tidak ditemukan.' }, { status: 404 });
  }

  // Allow quick status-only update or full metadata edit
  const isStatusOnly =
    typeof body.status === 'string' &&
    body.code === undefined &&
    body.name === undefined &&
    body.startDate === undefined &&
    body.endDate === undefined &&
    body.notes === undefined;

  let patch: {
    code?: string;
    name?: string;
    startDate?: string;
    endDate?: string;
    notes?: string;
    status?: PeriodStatus;
    actorName: string;
  };

  if (isStatusOnly) {
    const rawStatus = String(body.status);
    if (rawStatus !== 'active' && rawStatus !== 'draft' && rawStatus !== 'closed') {
      return NextResponse.json({ error: 'Status periode tidak valid.' }, { status: 400 });
    }
    patch = { status: rawStatus, actorName: auth.session.user.fullName };
  } else {
    const validated = validatePeriodPayload({
      code: body.code ?? existing.code,
      name: body.name ?? existing.name,
      startDate: body.startDate ?? existing.startDate,
      endDate: body.endDate ?? existing.endDate,
      status: body.status ?? existing.status,
      notes: body.notes ?? existing.notes,
      seedSource: 'clone',
    });
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }
    patch = {
      code: validated.data.code,
      name: validated.data.name,
      startDate: validated.data.startDate,
      endDate: validated.data.endDate,
      notes: validated.data.notes,
      status: validated.data.status,
      actorName: auth.session.user.fullName,
    };
  }

  const result = await updateEvaluationPeriod(periodId, patch);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.statusCode });
  }

  const action =
    patch.status === 'active' && existing.status !== 'active'
      ? 'PERIOD_ACTIVATE'
      : patch.status === 'closed' && existing.status !== 'closed'
        ? 'PERIOD_ARCHIVE'
        : 'PERIOD_UPDATE';

  await logActivity({
    userId: auth.session.user.id,
    actorName: auth.session.user.fullName,
    actorRole: auth.session.user.role,
    action,
    entityType: 'period',
    entityId: periodId,
    summary:
      action === 'PERIOD_ACTIVATE'
        ? `Mengaktifkan periode ${result.period.code} (${result.period.name})`
        : action === 'PERIOD_ARCHIVE'
          ? `Mengarsipkan periode ${result.period.code} (${result.period.name})`
          : `Memperbarui detail periode ${result.period.code} (${result.period.name})`,
    ipAddress: getClientIp(request),
  });

  const response = NextResponse.json({ ok: true, period: result.period });
  if (action === 'PERIOD_ACTIVATE') {
    response.cookies.set(PERIOD_COOKIE_NAME, String(periodId), {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  return response;
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: 'Asal permintaan tidak diizinkan.' }, { status: 403 });
  }
  const auth = await requireApiSession('periods:manage');
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const periodId = Number(id);
  if (!Number.isInteger(periodId) || periodId <= 0) {
    return NextResponse.json({ error: 'ID periode tidak valid.' }, { status: 400 });
  }

  const result = await deleteEvaluationPeriod(periodId);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.statusCode });
  }

  await logActivity({
    userId: auth.session.user.id,
    actorName: auth.session.user.fullName,
    actorRole: auth.session.user.role,
    action: 'PERIOD_DELETE',
    entityType: 'period',
    entityId: periodId,
    summary: `Menghapus periode ${result.deleted.code} (${result.deleted.name})`,
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ ok: true });
}
