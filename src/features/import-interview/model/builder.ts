import {
  estimateInterviewMinutes,
  validateInterview,
  type InterviewDefinition,
  type Question,
} from '@/entities/interview';

export interface BuilderOpenQuestion {
  id: string;
  type: 'open';
  prompt: string;
  helper: string;
  optional: boolean;
  maxAnswerSeconds: number;
  next: string;
}

export interface BuilderBinaryQuestion {
  id: string;
  type: 'binary';
  prompt: string;
  helper: string;
  positiveLabel: string;
  positiveKeywords: string;
  positiveNext: string;
  negativeLabel: string;
  negativeKeywords: string;
  negativeNext: string;
}

export type BuilderQuestion = BuilderOpenQuestion | BuilderBinaryQuestion;

export interface InterviewBuilderDraft {
  slug: string;
  title: string;
  description: string;
  locale: 'id-ID' | 'en-US';
  durationMode: 'auto' | 'manual';
  manualMinutes: number;
  consentTitle: string;
  consentBody: string;
  defaultMaxAnswerSeconds: number;
  perAnswerConfirm: boolean;
  finalReview: boolean;
  endTitle: string;
  endMessage: string;
  questions: BuilderQuestion[];
}

export const END_NODE_ID = 'selesai';

export function slugifyTitle(title: string): string {
  const normalized = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return normalized.length >= 2 ? normalized.slice(0, 60) : 'wawancara-baru';
}

export function createEmptyBuilderDraft(): InterviewBuilderDraft {
  return {
    slug: '',
    title: '',
    description: '',
    locale: 'id-ID',
    durationMode: 'auto',
    manualMinutes: 3,
    consentTitle: 'Sebelum kita mulai',
    consentBody:
      'Suara dan jawaban Anda direkam untuk membantu tim kami memahami masukan Anda dengan lebih baik.',
    defaultMaxAnswerSeconds: 90,
    perAnswerConfirm: true,
    finalReview: true,
    endTitle: 'Terima kasih!',
    endMessage: 'Semua jawaban Anda sudah tersimpan dengan aman.',
    questions: [
      {
        id: 'p1',
        type: 'open',
        prompt: 'Boleh perkenalkan nama atau panggilan Anda terlebih dahulu?',
        helper: '',
        optional: false,
        maxAnswerSeconds: 60,
        next: 'p2',
      },
      {
        id: 'p2',
        type: 'open',
        prompt: 'Ceritakan pengalaman atau pendapat Anda mengenai topik ini.',
        helper: '',
        optional: false,
        maxAnswerSeconds: 90,
        next: END_NODE_ID,
      },
    ],
  };
}

export function definitionToBuilderDraft(def: InterviewDefinition): InterviewBuilderDraft {
  const endNode = def.questions.find((q) => q.type === 'end');
  const endId = endNode?.id ?? END_NODE_ID;
  const nonEndQuestions = def.questions.filter((q) => q.type !== 'end');

  const mapped: BuilderQuestion[] = nonEndQuestions.map((q) => {
    if (q.type === 'open') {
      return {
        id: q.id,
        type: 'open',
        prompt: q.prompt,
        helper: q.helper ?? '',
        optional: Boolean(q.optional),
        maxAnswerSeconds: q.maxAnswerSeconds ?? def.settings.maxAnswerSeconds,
        next: q.next === endId ? END_NODE_ID : q.next,
      };
    }
    return {
      id: q.id,
      type: 'binary',
      prompt: q.prompt,
      helper: q.helper ?? '',
      positiveLabel: q.positive.label,
      positiveKeywords: (q.positive.keywords ?? []).join(', '),
      positiveNext: q.positive.next === endId ? END_NODE_ID : q.positive.next,
      negativeLabel: q.negative.label,
      negativeKeywords: (q.negative.keywords ?? []).join(', '),
      negativeNext: q.negative.next === endId ? END_NODE_ID : q.negative.next,
    };
  });

  return {
    slug: def.slug,
    title: def.title,
    description: def.description ?? '',
    locale: def.locale,
    durationMode: def.estimatedMinutes ? 'manual' : 'auto',
    manualMinutes: def.estimatedMinutes ?? estimateInterviewMinutes(def),
    consentTitle: def.settings.consent.title,
    consentBody: def.settings.consent.body,
    defaultMaxAnswerSeconds: def.settings.maxAnswerSeconds,
    perAnswerConfirm: def.settings.review.perAnswerConfirm,
    finalReview: def.settings.review.finalReview,
    endTitle: endNode && endNode.type === 'end' ? endNode.title : 'Terima kasih!',
    endMessage:
      endNode && endNode.type === 'end'
        ? endNode.message
        : 'Semua jawaban Anda sudah tersimpan dengan aman.',
    questions: mapped,
  };
}

function splitKeywords(raw: string): string[] | undefined {
  const list = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return list.length > 0 ? list : undefined;
}

export function builderDraftToDefinition(draft: InterviewBuilderDraft): InterviewDefinition {
  const slug = slugifyTitle(draft.slug.trim() || draft.title);
  const startId = draft.questions[0]?.id ?? 'p1';

  const questions: Question[] = draft.questions.map((q) => {
    if (q.type === 'open') {
      return {
        id: q.id,
        type: 'open',
        prompt: q.prompt.trim(),
        ...(q.helper.trim() ? { helper: q.helper.trim() } : {}),
        ...(q.optional ? { optional: true } : {}),
        ...(q.maxAnswerSeconds !== draft.defaultMaxAnswerSeconds
          ? { maxAnswerSeconds: q.maxAnswerSeconds }
          : {}),
        next: q.next || END_NODE_ID,
      };
    }

    const posKw = splitKeywords(q.positiveKeywords);
    const negKw = splitKeywords(q.negativeKeywords);

    return {
      id: q.id,
      type: 'binary',
      prompt: q.prompt.trim(),
      ...(q.helper.trim() ? { helper: q.helper.trim() } : {}),
      positive: {
        label: q.positiveLabel.trim() || 'Ya',
        ...(posKw ? { keywords: posKw } : {}),
        next: q.positiveNext || END_NODE_ID,
      },
      negative: {
        label: q.negativeLabel.trim() || 'Tidak',
        ...(negKw ? { keywords: negKw } : {}),
        next: q.negativeNext || END_NODE_ID,
      },
    };
  });

  questions.push({
    id: END_NODE_ID,
    type: 'end',
    title: draft.endTitle.trim() || 'Terima kasih!',
    message: draft.endMessage.trim() || 'Semua jawaban Anda sudah tersimpan dengan aman.',
  });

  return {
    schemaVersion: 1,
    slug,
    title: draft.title.trim(),
    ...(draft.description.trim() ? { description: draft.description.trim() } : {}),
    locale: draft.locale,
    ...(draft.durationMode === 'manual' ? { estimatedMinutes: Math.max(1, draft.manualMinutes) } : {}),
    settings: {
      review: {
        perAnswerConfirm: draft.perAnswerConfirm,
        finalReview: draft.finalReview,
      },
      maxAnswerSeconds: draft.defaultMaxAnswerSeconds,
      retentionDays: 365,
      consent: {
        version: 'v1',
        title: draft.consentTitle.trim() || 'Sebelum kita mulai',
        body:
          draft.consentBody.trim() ||
          'Suara dan jawaban Anda direkam untuk keperluan evaluasi tim kami.',
      },
    },
    start: startId,
    questions,
  };
}

export function previewEstimatedMinutes(draft: InterviewBuilderDraft): number {
  const def = builderDraftToDefinition({ ...draft, durationMode: 'auto' });
  return estimateInterviewMinutes(def);
}

export function nextAvailableQuestionId(questions: BuilderQuestion[]): string {
  const existing = new Set(questions.map((q) => q.id));
  let idx = questions.length + 1;
  while (existing.has(`p${idx}`)) {
    idx += 1;
  }
  return `p${idx}`;
}

export function validateBuilderDraftHuman(draft: InterviewBuilderDraft): string | null {
  if (!draft.title.trim()) {
    return 'Judul wawancara wajib diisi.';
  }
  if (draft.questions.length === 0) {
    return 'Tambahkan minimal 1 pertanyaan.';
  }
  for (let i = 0; i < draft.questions.length; i += 1) {
    if (!draft.questions[i]?.prompt.trim()) {
      return `Teks pertanyaan ke-${i + 1} belum diisi.`;
    }
  }
  const def = builderDraftToDefinition(draft);
  const res = validateInterview(def);
  if (!res.ok) {
    const first = res.error[0];
    return first
      ? `Alur pertanyaan perlu diperbaiki (${first.message}).`
      : 'Alur pertanyaan tidak valid.';
  }
  return null;
}
