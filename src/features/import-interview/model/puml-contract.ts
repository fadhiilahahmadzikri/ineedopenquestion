import { INTERVIEW_FIELD_LIMITS, type PromptMediaConfig } from '@/entities/interview';

export type InterviewImportCodeFormat = 'json' | 'puml';

export const PUML_KEYWORDS = {
  STARTUML: '@startuml',
  ENDUML: '@enduml',
  TERMINAL_NODE: '[*]',
  TITLE_PREFIX: 'title ',
  STATE_PREFIX: 'state ',
  ARROW: '-->',
} as const;

export const PUML_STEREOTYPES = {
  OPEN: 'open',
  BINARY: 'binary',
} as const;

export type PumlQuestionStereotype =
  (typeof PUML_STEREOTYPES)[keyof typeof PUML_STEREOTYPES];

export const PUML_META_KEYS = {
  HELPER: 'helper',
  OPTIONAL: 'optional',
  MAX: 'max',
  DISABLED: 'disabled',
  MEDIA: 'media',
  MEDIA_KIND: 'mediaKind',
  MEDIA_ORIENT: 'mediaOrient',
  MEDIA_ROTATE: 'mediaRotate',
  MEDIA_AUTOPLAY: 'mediaAutoPlay',
} as const;

export const PUML_FORBIDDEN_LINE_PATTERNS: ReadonlyArray<{
  pattern: RegExp;
  label: string;
}> = [
  { pattern: /^```/, label: 'Blok kode Markdown (```)' },
  { pattern: /^skinparam\b/i, label: 'Direktif skinparam' },
  { pattern: /^partition\b/i, label: 'Blok partition legacy' },
  { pattern: /^if\s*\(/i, label: 'Kondisi if/else activity diagram' },
  { pattern: /^else\b/i, label: 'Blok else activity diagram' },
  { pattern: /^endif\b/i, label: 'Blok endif activity diagram' },
  { pattern: /^detach\b/i, label: 'Perintah detach legacy' },
  { pattern: /^legend\b/i, label: 'Blok legend' },
  { pattern: /^start$/i, label: 'Kata kunci start activity (gunakan [*] --> id)' },
  { pattern: /^stop$/i, label: 'Kata kunci stop activity (gunakan id --> [*])' },
  { pattern: /^:[^;]*;$/, label: 'Sintaks aksi titik-dua (:...;) activity diagram' },
];

export interface PumlConstraintError {
  line: number;
  gate: 'envelope' | 'nodes_and_attributes' | 'edges_and_dag';
  message: string;
}

export interface PumlParsedOpenQuestion {
  id: string;
  type: 'open';
  prompt: string;
  helper: string;
  disabled: boolean;
  promptMedia?: PromptMediaConfig;
  optional: boolean;
  maxAnswerSeconds?: number;
  next: string;
}

export interface PumlParsedBinaryQuestion {
  id: string;
  type: 'binary';
  prompt: string;
  helper: string;
  disabled: boolean;
  promptMedia?: PromptMediaConfig;
  positiveLabel: string;
  positiveNext: string;
  negativeLabel: string;
  negativeNext: string;
}

export type PumlParsedQuestion = PumlParsedOpenQuestion | PumlParsedBinaryQuestion;

export interface ParsedPumlInterview {
  title?: string;
  startId: string;
  questions: PumlParsedQuestion[];
}

export type PumlMilestoneKey =
  | 'envelope'
  | 'nodes_and_attributes'
  | 'edges_and_dag'
  | 'reconcile_diff';

export type PumlMilestoneStatus = 'pending' | 'passed' | 'failed';

export interface PumlMilestoneResult {
  key: PumlMilestoneKey;
  label: string;
  status: PumlMilestoneStatus;
  detail: string;
}

export const PUML_MILESTONE_TITLES: Record<PumlMilestoneKey, string> = {
  envelope: '1. Bingkai & Sintaks @startuml',
  nodes_and_attributes: '2. Deklarasi ID, Tipe & Batas Karakter',
  edges_and_dag: '3. Koneksi Kabel & Validasi Graf DAG',
  reconcile_diff: '4. Pembaruan & Diff terhadap Draf',
};

export type PumlDiffChangeKind = 'added' | 'modified' | 'reordered' | 'removed';

export interface PumlDiffItem {
  id: string;
  kind: PumlDiffChangeKind;
  orderNumber: number;
  promptPreview: string;
  changedFields: string[];
  hasAudioAsset?: boolean;
}

export interface PumlDiffSummary {
  titleChanged: boolean;
  startChanged: boolean;
  addedCount: number;
  modifiedCount: number;
  reorderedCount: number;
  removedCount: number;
  unchangedCount: number;
  preservedAudioCount: number;
  removedAudioIds: string[];
  items: PumlDiffItem[];
  hasAnyChange: boolean;
}

export const PUML_FIELD_BOUNDS_DOC = {
  PROMPT_MIN: INTERVIEW_FIELD_LIMITS.PROMPT_MIN,
  PROMPT_MAX: INTERVIEW_FIELD_LIMITS.PROMPT_MAX,
  HELPER_MAX: INTERVIEW_FIELD_LIMITS.HELPER_MAX,
  BRANCH_LABEL_MIN: INTERVIEW_FIELD_LIMITS.BRANCH_LABEL_MIN,
  BRANCH_LABEL_MAX: INTERVIEW_FIELD_LIMITS.BRANCH_LABEL_MAX,
  TITLE_MAX: INTERVIEW_FIELD_LIMITS.TITLE_MAX,
  MAX_ANSWER_SECONDS_MIN: INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MIN,
  MAX_ANSWER_SECONDS_MAX: INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MAX,
  QUESTIONS_MAX: INTERVIEW_FIELD_LIMITS.QUESTIONS_MAX - 1,
} as const;
