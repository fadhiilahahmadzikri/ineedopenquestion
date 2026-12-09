import { PUML_KEYWORDS, type InterviewImportCodeFormat } from './puml-contract';

/**
 * Classifies pasted text or file contents as either JSON or PlantUML based on leading tokens.
 */
export function detectInterviewImportFormat(
  rawText: string,
  fileName?: string,
): InterviewImportCodeFormat {
  const lowerName = fileName?.trim().toLowerCase() ?? '';
  if (lowerName.endsWith('.puml') || lowerName.endsWith('.plantuml')) {
    return 'puml';
  }
  if (lowerName.endsWith('.json')) {
    return 'json';
  }

  const trimmed = rawText.trimStart();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return 'json';
  }
  if (
    trimmed.startsWith(PUML_KEYWORDS.STARTUML) ||
    new RegExp(`^${PUML_KEYWORDS.STARTUML}\\b`, 'm').test(rawText)
  ) {
    return 'puml';
  }
  return 'json';
}
