'use client';

import { useMemo } from 'react';
import { TopperMultiSelectRow, type TopperMultiSelectOption } from '@/shared/ui/topper-multi-select';
import type { ArchiveOverviewData } from '../api/archive.client';

interface InterviewScopeTopperProps {
  interviews: ArchiveOverviewData['interviews'];
  linkedIds: ReadonlySet<string>;
  disabled?: boolean;
  onToggleInterviewLink: (interviewId: string, isActive: boolean) => void;
}

const SCOPE_INFO_TOOLTIP =
  'Centang wawancara tertentu, atau kosongkan untuk meng-backup semua wawancara.';

/**
 * Channel-scoped multi-select adapter linking one active webhook destination to interviews
 * inside a top-down Topper drawer.
 */
export function InterviewScopeTopper({
  interviews,
  linkedIds,
  disabled = false,
  onToggleInterviewLink,
}: InterviewScopeTopperProps) {
  const options = useMemo<TopperMultiSelectOption<string>[]>(
    () =>
      interviews.map((interview) => ({
        value: interview.id,
        label: interview.title,
        description: `/${interview.slug}`,
      })),
    [interviews],
  );

  return (
    <TopperMultiSelectRow
      label="Cakupan wawancara"
      drawerTitle="Cakupan Wawancara"
      infoTooltip={SCOPE_INFO_TOOLTIP}
      infoTooltipLabel="Informasi cakupan wawancara"
      values={linkedIds}
      options={options}
      emptySummary="Semua wawancara"
      formatSummary={(selected) => {
        if (selected.length === 0) return 'Semua wawancara';
        if (selected.length === 1) return selected[0]?.label ?? '1 wawancara';
        return `${selected.length} wawancara`;
      }}
      searchThreshold={4}
      searchPlaceholder="Cari judul wawancara"
      emptyText="Tidak ada wawancara yang cocok."
      monoDescription
      disabled={disabled}
      onToggleValue={onToggleInterviewLink}
    />
  );
}
