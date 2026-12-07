export { getDefaultLexicon, getQuestionLexicon } from './config/lexicons';
export {
  classifyBinary,
  normalizeTranscript,
  type BinaryLexicon,
  type Classification,
} from './lib/classify-binary';
export {
  deriveFlow,
  nextId,
  offPathAnswerIds,
  type ActiveAnswer,
  type FlowState,
  type Polarity,
} from './model/flow';
export { computeProgress, shortestRemaining, type ProgressSnapshot } from './model/progress';
export {
  binaryQuestionSchema,
  branchSchema,
  endQuestionSchema,
  interviewSchema,
  openQuestionSchema,
  qidSchema,
  questionSchema,
  type BinaryQuestion,
  type Branch,
  type EndQuestion,
  type InterviewDefinition,
  type OpenQuestion,
  type Question,
  type SupportedInterviewLocale,
} from './model/schema';
export { validateInterview, type ValidationIssue } from './model/validate';
