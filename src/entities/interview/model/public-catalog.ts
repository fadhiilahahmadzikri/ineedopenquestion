import type { SelfieMode } from './schema';

export interface PublicInterviewCatalogItem {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  organizerName: string;
  organizerSlug: string | null;
  questionCount: number;
  estimatedMinutes: number;
  locale: 'id-ID' | 'en-US';
  selfieMode: SelfieMode;
  updatedAt: string;
}

export interface PublicOrganizerChip {
  name: string;
  slug: string | null;
  interviewCount: number;
}

export interface PublicInterviewCatalogResult {
  items: PublicInterviewCatalogItem[];
  organizers: PublicOrganizerChip[];
}
