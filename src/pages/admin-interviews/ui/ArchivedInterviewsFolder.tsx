'use client';

import { useMemo } from 'react';
import type { ArchivedInterviewPreview } from '@/entities/interview/server';
import { PAGE_ROUTES } from '@/shared/config';
import { GlassFolder, type FolderFile, type GlassFolderLabels } from '@/shared/ui/glass-folder';

const ARCHIVE_FOLDER_LABELS: Partial<GlassFolderLabels> = {
  openVerb: 'Buka folder',
  closeVerb: 'Tutup folder',
  contentsSuffix: 'isi folder',
  menuSuffix: 'opsi',
  itemSingular: 'wawancara',
  itemPlural: 'wawancara',
  emptyLabel: 'Arsip kosong',
  untitledPrefix: 'Wawancara',
  justNow: 'Baru saja',
  openMenuLabel: 'Buka folder',
  closeMenuLabel: 'Tutup folder',
  addLabelPrefix: 'Tambah item ke',
  moreLabelPrefix: 'Opsi lainnya untuk',
  linkActionLabelPrefix: 'Lihat semua isi',
};

interface ArchivedInterviewsFolderProps {
  archivedCount: number;
  previews: ArchivedInterviewPreview[];
  archivedHref: string;
}

/**
 * Conditional Archive folder dock placed on Daftar Wawancara when at least one
 * interview is archived, exposing the latest 4 archived interviews inside a
 * tactile GlassFolder with direct links into each interview and the full archive.
 */
export function ArchivedInterviewsFolder({
  archivedCount,
  previews,
  archivedHref,
}: ArchivedInterviewsFolderProps) {
  const files = useMemo<FolderFile[]>(
    () =>
      previews.map((item) => ({
        name: item.title,
        meta: `${item.sessionCount} sesi`,
        href: PAGE_ROUTES.ADMIN_INTERVIEW(item.id),
      })),
    [previews],
  );

  return (
    <section
      aria-label="Folder Arsip Wawancara"
      className="flex flex-col items-center gap-2 border-t border-border/60 pt-12 sm:items-start"
    >
      <GlassFolder
        label="Arsip Wawancara"
        meta={`${archivedCount} wawancara`}
        tone="auto"
        art="none"
        action="link"
        actionHref={archivedHref}
        actionLabel={`Buka semua arsip wawancara (${archivedCount})`}
        files={files}
        width={296}
        appear={false}
        labels={ARCHIVE_FOLDER_LABELS}
      />
    </section>
  );
}
