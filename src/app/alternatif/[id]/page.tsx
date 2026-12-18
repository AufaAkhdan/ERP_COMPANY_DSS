import { notFound } from 'next/navigation';
import { AppShell } from '@/components/ui/AppShell';
import { AlternativeDetailClient } from '@/components/features/AlternativeDetailClient';
import { requirePageSession } from '@/lib/auth';
import { getSelectedSpkContext } from '@/lib/period';
import { computeSmart } from '@/lib/smart-engine';

export const dynamic = 'force-dynamic';

export default async function AlternativeDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ banding?: string }>;
}) {
  const session = await requirePageSession();
  const [{ id }, { banding }, { alternatives, criteria, assumptions }] = await Promise.all([
    params,
    searchParams,
    getSelectedSpkContext(),
  ]);

  const altId = Number(id);
  if (!Number.isInteger(altId) || altId <= 0) {
    notFound();
  }

  const smart = computeSmart(alternatives, criteria, assumptions);
  const primary = smart.rows.find((r) => r.alternative.id === altId);
  if (!primary) {
    notFound();
  }

  const compareId = Number(banding);
  const comparator =
    (Number.isInteger(compareId) && compareId !== primary.alternative.id
      ? smart.rows.find((r) => r.alternative.id === compareId)
      : null) ||
    smart.sorted.find((r) => r.alternative.id !== primary.alternative.id) ||
    null;

  return (
    <AppShell user={session.user}>
      <AlternativeDetailClient smart={smart} primary={primary} comparator={comparator} />
    </AppShell>
  );
}
