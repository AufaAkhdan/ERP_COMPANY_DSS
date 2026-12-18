import { NextResponse, type NextRequest } from 'next/server';
import { requireApiSession } from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import { buildCsvExport, buildExcelWorkbookBuffer } from '@/lib/export-xlsx';
import { getSelectedSpkContext } from '@/lib/period';
import { computeSensitivity, computeSmart } from '@/lib/smart-engine';
import { getClientIp } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await requireApiSession('export:run');
  if (!auth.ok) return auth.response;

  const format = request.nextUrl.searchParams.get('format') === 'csv' ? 'csv' : 'xlsx';
  const reqPeriodId = Number(request.nextUrl.searchParams.get('periodId') || 0);
  const { period, alternatives, criteria, assumptions } = await getSelectedSpkContext(
    Number.isInteger(reqPeriodId) && reqPeriodId > 0 ? reqPeriodId : null,
  );
  const smart = computeSmart(alternatives, criteria, assumptions);
  const safeCode = period.code.replace(/[^A-Za-z0-9_-]/g, '_');

  await logActivity({
    userId: auth.session.user.id,
    actorName: auth.session.user.fullName,
    actorRole: auth.session.user.role,
    action: 'EXPORT_REPORT',
    entityType: 'export',
    entityId: format,
    summary: `[${period.code}] Mengunduh laporan SPK format .${format}`,
    ipAddress: getClientIp(request),
  });

  if (format === 'csv') {
    const csv = buildCsvExport(smart);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="SPK_ERP_SMART_${safeCode}.csv"`,
      },
    });
  }

  const sensitivity = computeSensitivity(alternatives, criteria, assumptions);
  const buffer = await buildExcelWorkbookBuffer(smart, sensitivity);
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="SPK_ERP_SMART_${safeCode}.xlsx"`,
    },
  });
}
