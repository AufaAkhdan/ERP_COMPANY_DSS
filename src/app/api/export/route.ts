import { NextResponse, type NextRequest } from 'next/server';
import { requireApiSession } from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import { getSpkData } from '@/lib/db';
import { buildCsvExport, buildExcelWorkbookBuffer } from '@/lib/export-xlsx';
import { computeSensitivity, computeSmart } from '@/lib/smart-engine';
import { getClientIp } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await requireApiSession('export:run');
  if (!auth.ok) return auth.response;

  const format = request.nextUrl.searchParams.get('format') === 'csv' ? 'csv' : 'xlsx';
  const { alternatives, criteria, assumptions } = await getSpkData();
  const smart = computeSmart(alternatives, criteria, assumptions);

  await logActivity({
    userId: auth.session.user.id,
    actorName: auth.session.user.fullName,
    actorRole: auth.session.user.role,
    action: 'EXPORT_REPORT',
    entityType: 'export',
    entityId: format,
    summary: `Mengunduh laporan SPK format .${format}`,
    ipAddress: getClientIp(request),
  });

  if (format === 'csv') {
    const csv = buildCsvExport(smart);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="SPK_ERP_SMART.csv"',
      },
    });
  }

  const sensitivity = computeSensitivity(alternatives, criteria, assumptions);
  const buffer = await buildExcelWorkbookBuffer(smart, sensitivity);
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="SPK_ERP_SMART.xlsx"',
    },
  });
}
