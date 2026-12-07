import Link from 'next/link';
import { ArrowLeftIcon } from 'lucide-react';
import { listMaskedDestinations } from '@/features/archive-audio/server';
import { InterviewBuilderForm } from '@/features/import-interview';
import { PAGE_ROUTES } from '@/shared/config';
import { Button } from '@/shared/ui/button';

export async function AdminInterviewNewPage() {
  const destinations = await listMaskedDestinations();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Button
          render={<Link href={PAGE_ROUTES.ADMIN_HOME} />}
          nativeButton={false}
          variant="ghost"
          size="sm"
          className="w-fit"
        >
          <ArrowLeftIcon data-icon="inline-start" />
          Kembali ke Daftar Wawancara
        </Button>
        <h1 className="text-xl font-semibold tracking-tight">Buat Wawancara Baru</h1>
        <p className="text-sm text-muted-foreground">
          Tulis judul, atur daftar pertanyaan, dan nyalakan saluran webhook yang diinginkan.
        </p>
      </div>

      <InterviewBuilderForm availableDestinations={destinations} />
    </div>
  );
}
