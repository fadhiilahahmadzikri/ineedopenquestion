import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { buildExportData, formatExportCsv } from '@/features/export-responses/server';
import { MIME_TYPES } from '@/shared/config';
import { getRequestId, problemResponse, requireAdminRoute } from '../_lib/handler';

export async function adminExportHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request);
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const interviewId = request.nextUrl.searchParams.get('interviewId') || undefined;
  const format = request.nextUrl.searchParams.get('format') === 'csv' ? 'csv' : 'json';
  const includeHistory = request.nextUrl.searchParams.get('includeHistory') === '1';

  const rows = await buildExportData({ interviewId, includeHistory });

  if (format === 'csv') {
    return new NextResponse(formatExportCsv(rows), {
      headers: {
        'Content-Type': MIME_TYPES.CSV,
        'Content-Disposition': 'attachment; filename="interview-responses.csv"',
      },
    });
  }

  return NextResponse.json({ rows });
}
