import Link from 'next/link';
import { listMaskedDestinations } from '@/features/archive-audio/server';
import { InterviewBuilderForm } from '@/features/import-interview';
import { PAGE_ROUTES } from '@/shared/config';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/shared/ui/breadcrumb';

export async function AdminInterviewNewPage() {
  const destinations = await listMaskedDestinations();

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="sticky top-14 z-15 -mx-6 border-b border-border/60 bg-background/95 px-6 py-3 backdrop-blur-sm">
        <div className="flex flex-col gap-1.5">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink render={<Link href={PAGE_ROUTES.ADMIN_HOME} />}>
                  Wawancara
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Buat Baru</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <h1 className="text-xl font-semibold tracking-tight">Buat Wawancara Baru</h1>
          <p className="text-xs text-muted-foreground">
            Tulis judul, atur daftar pertanyaan, dan nyalakan saluran webhook yang diinginkan.
          </p>
        </div>
      </div>

      <InterviewBuilderForm availableDestinations={destinations} />
    </div>
  );
}
