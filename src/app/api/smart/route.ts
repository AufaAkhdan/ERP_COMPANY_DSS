import { NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/auth';
import { checkDatabaseHealth, getSpkData } from '@/lib/db';
import { computeSensitivity, computeSmart } from '@/lib/smart-engine';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireApiSession('spk:read');
  if (!auth.ok) return auth.response;

  const { alternatives, criteria, assumptions } = await getSpkData();
  const smart = computeSmart(alternatives, criteria, assumptions);
  const sensitivity = computeSensitivity(alternatives, criteria, assumptions);
  const db = await checkDatabaseHealth();

  return NextResponse.json({ smart, sensitivity, db });
}
