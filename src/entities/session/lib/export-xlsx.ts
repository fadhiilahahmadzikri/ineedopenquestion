import writeXlsxFile from 'write-excel-file/universal';
import type { ExportSessionRecord } from './export-types';
import { buildExportWorkbookSheets } from './export-workbook';

export async function buildExportExcelBytes(
  sessions: ReadonlyArray<ExportSessionRecord>,
): Promise<Uint8Array<ArrayBuffer>> {
  const sheets = buildExportWorkbookSheets(sessions);
  const ab = await writeXlsxFile(sheets).toArrayBuffer();
  return new Uint8Array(ab);
}

export async function buildExportExcelBlob(
  sessions: ReadonlyArray<ExportSessionRecord>,
): Promise<Blob> {
  const sheets = buildExportWorkbookSheets(sessions);
  return writeXlsxFile(sheets).toBlob();
}
