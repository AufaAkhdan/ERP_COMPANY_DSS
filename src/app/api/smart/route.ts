import { NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/auth';
import { checkDatabaseHealth } from '@/lib/db';
import { getSelectedSpkContext } from '@/lib/period';
import { computeSensitivity, computeSmart } from '@/lib/smart-engine';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireApiSession('spk:read');
  if (!auth.ok) return auth.response;

  const { period, alternatives, criteria, assumptions } = await getSelectedSpkContext();
  const smart = computeSmart(alternatives, criteria, assumptions);
  const sensitivity = computeSensitivity(alternatives, criteria, assumptions);
  const db = await checkDatabaseHealth();

  return NextResponse.json({ period, smart, sensitivity, db });
}
