import { listSessionsForAdmin } from '@/entities/session/server';
import { ExportResponsesPopover } from '@/features/export-responses';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { AdminSessionsTable } from '@/widgets/admin-sessions-table';

export async function AdminSessionsPage() {
  const sessions = await listSessionsForAdmin({ limit: 100 });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Jawaban Masuk</h1>
          <p className="text-sm text-muted-foreground">
            Dengarkan rekaman suara, baca transkrip, atau unduh semua jawaban responden.
          </p>
        </div>
        <ExportResponsesPopover />
      </div>

      <Card>
        <CardHeader className="border-b border-border/60">
          <CardTitle className="text-base">Riwayat Narasumber ({sessions.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <AdminSessionsTable sessions={sessions} />
        </CardContent>
      </Card>
    </div>
  );
}
