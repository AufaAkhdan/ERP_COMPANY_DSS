import { NextResponse, type NextRequest } from 'next/server';
import { requireApiSession } from '@/lib/auth';
import { getPeriodById } from '@/lib/db';
import { PERIOD_COOKIE_NAME } from '@/lib/period';
import { assertSameOrigin } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: 'Asal permintaan tidak diizinkan.' }, { status: 403 });
  }
  const auth = await requireApiSession('spk:read');
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Format payload JSON tidak valid.' }, { status: 400 });
  }

  const periodId = Number(body.periodId);
  if (!Number.isInteger(periodId) || periodId <= 0) {
    return NextResponse.json({ error: 'ID periode tidak valid.' }, { status: 400 });
  }

  const period = await getPeriodById(periodId);
  if (!period) {
    return NextResponse.json({ error: 'Periode tidak ditemukan.' }, { status: 404 });
  }

  const response = NextResponse.json({ ok: true, period });
  response.cookies.set(PERIOD_COOKIE_NAME, String(period.id), {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}
