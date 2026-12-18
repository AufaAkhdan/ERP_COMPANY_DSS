import { NextResponse, type NextRequest } from 'next/server';
import { requireApiSession } from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import { resetSpkDatasetOnly } from '@/lib/db';
import { resolvePeriodContext } from '@/lib/period';
import { assertSameOrigin, getClientIp } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: 'Asal permintaan tidak diizinkan.' }, { status: 403 });
  }
  const auth = await requireApiSession('dataset:reset');
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Format payload JSON tidak valid.' }, { status: 400 });
  }

  if (String(body.confirmWord ?? '').trim() !== 'RESET') {
    return NextResponse.json(
      { error: 'Ketik kata RESET dengan huruf kapital persis untuk mengonfirmasi reset dataset.' },
      { status: 400 },
    );
  }

  const ctx = await resolvePeriodContext();
  if (ctx.isReadOnly) {
    return NextResponse.json(
      { error: `Periode ${ctx.period.code} berstatus Selesai (Arsip) dan tidak dapat direset.` },
      { status: 409 },
    );
  }

  const target = await resetSpkDatasetOnly(ctx.period.id);

  await logActivity({
    userId: auth.session.user.id,
    actorName: auth.session.user.fullName,
    actorRole: auth.session.user.role,
    action: 'DATASET_RESET',
    entityType: 'dataset',
    entityId: target.id,
    summary: `[${target.code}] Memulihkan dataset SPK ke kondisi awal (15 ERP, 5 kriteria, kurs Rp 18.379)`,
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ ok: true, periodCode: target.code });
}
