import {
  INTERVIEW_FIELD_LIMITS,
  INTERVIEW_QID_REGEX,
  validateQuestionMediaUrl,
} from '@/entities/interview';
import {
  PROMPT_MEDIA_KINDS,
  PROMPT_MEDIA_ORIENTATIONS,
  type PromptMediaKind,
  type PromptMediaOrientation,
} from '@/shared/config';
import { END_NODE_ID } from './builder';
import {
  PUML_KEYWORDS,
  PUML_META_KEYS,
  PUML_STEREOTYPES,
  type PumlConstraintError,
  type PumlQuestionStereotype,
} from './puml-contract';

export interface RawStateDecl {
  line: number;
  id: string;
  prompt: string;
  stereotype: PumlQuestionStereotype;
}

export interface RawMetaSpec {
  helper?: string;
  optional?: boolean;
  maxAnswerSeconds?: number;
  disabled?: boolean;
  mediaUrl?: string;
  mediaKind?: PromptMediaKind;
  mediaOrientation?: PromptMediaOrientation;
  mediaRotate?: boolean;
  mediaAutoPlay?: boolean;
}

export interface RawArrow {
  line: number;
  source: string;
  target: string;
  label?: string;
}

function unescapePumlString(escaped: string, allowPipe = false): string {
  let out = '';
  for (let i = 0; i < escaped.length; i += 1) {
    const ch = escaped[i]!;
    if (ch === '\\' && i + 1 < escaped.length) {
      const next = escaped[i + 1]!;
      if (next === 'n') {
        out += '\n';
        i += 1;
        continue;
      }
      if (next === '"' || next === '\\' || (allowPipe && next === '|')) {
        out += next;
        i += 1;
        continue;
      }
    }
    out += ch;
  }
  return out;
}

function splitUnescapedPipes(raw: string): string[] {
  const parts: string[] = [];
  let current = '';
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i]!;
    if (ch === '\\' && i + 1 < raw.length && raw[i + 1] === '|') {
      current += '\\|';
      i += 1;
      continue;
    }
    if (ch === '|') {
      parts.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  parts.push(current.trim());
  return parts.filter(Boolean);
}

/**
 * Parses a single `state "prompt" as <id> <<open|binary>>` declaration line.
 */
export function parseStateDeclaration(
  lineText: string,
  lineNo: number,
  errors: PumlConstraintError[],
): RawStateDecl | null {
  const afterState = lineText.slice(PUML_KEYWORDS.STATE_PREFIX.length).trimStart();
  if (!afterState.startsWith('"')) {
    errors.push({
      line: lineNo,
      gate: 'nodes_and_attributes',
      message: `Baris ${lineNo}: Deklarasi pertanyaan harus diawali state "teks pertanyaan" as <id> <<open|binary>>.`,
    });
    return null;
  }

  let endQuoteIdx = -1;
  for (let i = 1; i < afterState.length; i += 1) {
    const ch = afterState[i]!;
    if (ch === '\\') {
      i += 1;
      continue;
    }
    if (ch === '"') {
      endQuoteIdx = i;
      break;
    }
  }

  if (endQuoteIdx === -1) {
    errors.push({
      line: lineNo,
      gate: 'nodes_and_attributes',
      message: `Baris ${lineNo}: Tanda kutip penutup teks pertanyaan tidak ditemukan.`,
    });
    return null;
  }

  const prompt = unescapePumlString(afterState.slice(1, endQuoteIdx)).trim();
  const tail = afterState.slice(endQuoteIdx + 1).trim();
  const tailMatch = /^as\s+([A-Za-z0-9_-]+)\s*<<\s*([a-zA-Z]+)\s*>>$/.exec(tail);
  if (!tailMatch) {
    errors.push({
      line: lineNo,
      gate: 'nodes_and_attributes',
      message: `Baris ${lineNo}: Gunakan format akhiran "as <id> <<open>>" atau "as <id> <<binary>>".`,
    });
    return null;
  }

  const id = tailMatch[1]!;
  const rawStereotype = tailMatch[2]!.toLowerCase();

  if (!INTERVIEW_QID_REGEX.test(id) || id.length > INTERVIEW_FIELD_LIMITS.QID_MAX) {
    errors.push({
      line: lineNo,
      gate: 'nodes_and_attributes',
      message: `Baris ${lineNo}: ID "${id}" harus huruf kecil/angka/underscore, diawali huruf (maks ${INTERVIEW_FIELD_LIMITS.QID_MAX} karakter).`,
    });
    return null;
  }

  if (id === END_NODE_ID) {
    errors.push({
      line: lineNo,
      gate: 'nodes_and_attributes',
      message: `Baris ${lineNo}: ID "${END_NODE_ID}" dicadangkan untuk node akhir [*].`,
    });
    return null;
  }

  if (
    rawStereotype !== PUML_STEREOTYPES.OPEN &&
    rawStereotype !== PUML_STEREOTYPES.BINARY
  ) {
    errors.push({
      line: lineNo,
      gate: 'nodes_and_attributes',
      message: `Baris ${lineNo}: Tipe pertanyaan "<<${rawStereotype}>>" tidak dikenal. Gunakan <<open>> atau <<binary>>.`,
    });
    return null;
  }

  if (prompt.length < INTERVIEW_FIELD_LIMITS.PROMPT_MIN) {
    errors.push({
      line: lineNo,
      gate: 'nodes_and_attributes',
      message: `Baris ${lineNo}: Teks pertanyaan untuk "${id}" wajib diisi.`,
    });
    return null;
  }

  if (prompt.length > INTERVIEW_FIELD_LIMITS.PROMPT_MAX) {
    errors.push({
      line: lineNo,
      gate: 'nodes_and_attributes',
      message: `Baris ${lineNo}: Teks pertanyaan "${id}" melebihi batas ${INTERVIEW_FIELD_LIMITS.PROMPT_MAX} karakter.`,
    });
    return null;
  }

  return {
    line: lineNo,
    id,
    prompt,
    stereotype: rawStereotype,
  };
}

/**
 * Parses a `<id> : helper=... | optional=... | max=... | disabled=...` attribute line.
 */
export function parseMetaLine(
  lineText: string,
  lineNo: number,
  errors: PumlConstraintError[],
): { id: string; spec: RawMetaSpec } | null {
  const colonIdx = lineText.indexOf(':');
  if (colonIdx === -1) return null;

  const id = lineText.slice(0, colonIdx).trim();
  if (!INTERVIEW_QID_REGEX.test(id)) return null;

  const body = lineText.slice(colonIdx + 1).trim();
  if (!body) return null;

  const spec: RawMetaSpec = {};
  for (const segment of splitUnescapedPipes(body)) {
    const eqIdx = segment.indexOf('=');
    if (eqIdx === -1) {
      errors.push({
        line: lineNo,
        gate: 'nodes_and_attributes',
        message: `Baris ${lineNo}: Atribut "${segment}" pada "${id}" harus memakai format key=value.`,
      });
      continue;
    }

    const rawKey = segment.slice(0, eqIdx).trim();
    const keyLower = rawKey.toLowerCase();
    const rawVal = segment.slice(eqIdx + 1).trim();

    if (keyLower === PUML_META_KEYS.HELPER) {
      const helperText = unescapePumlString(rawVal, true).trim();
      if (helperText.length > INTERVIEW_FIELD_LIMITS.HELPER_MAX) {
        errors.push({
          line: lineNo,
          gate: 'nodes_and_attributes',
          message: `Baris ${lineNo}: Teks helper "${id}" melebihi ${INTERVIEW_FIELD_LIMITS.HELPER_MAX} karakter.`,
        });
      } else {
        spec.helper = helperText;
      }
      continue;
    }

    if (keyLower === PUML_META_KEYS.OPTIONAL) {
      if (rawVal !== 'true' && rawVal !== 'false') {
        errors.push({
          line: lineNo,
          gate: 'nodes_and_attributes',
          message: `Baris ${lineNo}: Atribut optional pada "${id}" harus bernilai true atau false.`,
        });
      } else {
        spec.optional = rawVal === 'true';
      }
      continue;
    }

    if (keyLower === PUML_META_KEYS.DISABLED) {
      if (rawVal !== 'true' && rawVal !== 'false') {
        errors.push({
          line: lineNo,
          gate: 'nodes_and_attributes',
          message: `Baris ${lineNo}: Atribut disabled pada "${id}" harus bernilai true atau false.`,
        });
      } else {
        spec.disabled = rawVal === 'true';
      }
      continue;
    }

    if (keyLower === PUML_META_KEYS.MAX) {
      const numMatch = /^(\d+)s?$/.exec(rawVal);
      if (!numMatch) {
        errors.push({
          line: lineNo,
          gate: 'nodes_and_attributes',
          message: `Baris ${lineNo}: Atribut max pada "${id}" harus berupa angka detik (misal max=60s).`,
        });
        continue;
      }
      const seconds = Number.parseInt(numMatch[1]!, 10);
      if (
        seconds < INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MIN ||
        seconds > INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MAX
      ) {
        errors.push({
          line: lineNo,
          gate: 'nodes_and_attributes',
          message: `Baris ${lineNo}: Batas detik "${id}" harus di antara ${INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MIN}..${INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MAX}s.`,
        });
        continue;
      }
      spec.maxAnswerSeconds = seconds;
      continue;
    }

    if (keyLower === PUML_META_KEYS.MEDIA) {
      const mediaUrl = unescapePumlString(rawVal, true).trim();
      const mediaRes = validateQuestionMediaUrl(mediaUrl);
      if (!mediaRes.ok) {
        errors.push({
          line: lineNo,
          gate: 'nodes_and_attributes',
          message: `Baris ${lineNo}: URL media pada "${id}" tidak valid (${mediaRes.error.message}).`,
        });
      } else {
        spec.mediaUrl = mediaRes.value;
      }
      continue;
    }

    if (keyLower === PUML_META_KEYS.MEDIA_KIND.toLowerCase()) {
      if (!PROMPT_MEDIA_KINDS.includes(rawVal as PromptMediaKind)) {
        errors.push({
          line: lineNo,
          gate: 'nodes_and_attributes',
          message: `Baris ${lineNo}: Atribut mediaKind pada "${id}" harus salah satu dari: ${PROMPT_MEDIA_KINDS.join(', ')}.`,
        });
      } else {
        spec.mediaKind = rawVal as PromptMediaKind;
      }
      continue;
    }

    if (keyLower === PUML_META_KEYS.MEDIA_ORIENT.toLowerCase()) {
      if (!PROMPT_MEDIA_ORIENTATIONS.includes(rawVal as PromptMediaOrientation)) {
        errors.push({
          line: lineNo,
          gate: 'nodes_and_attributes',
          message: `Baris ${lineNo}: Atribut mediaOrient pada "${id}" harus salah satu dari: ${PROMPT_MEDIA_ORIENTATIONS.join(', ')}.`,
        });
      } else {
        spec.mediaOrientation = rawVal as PromptMediaOrientation;
      }
      continue;
    }

    if (keyLower === PUML_META_KEYS.MEDIA_ROTATE.toLowerCase()) {
      if (rawVal !== 'true' && rawVal !== 'false') {
        errors.push({
          line: lineNo,
          gate: 'nodes_and_attributes',
          message: `Baris ${lineNo}: Atribut mediaRotate pada "${id}" harus bernilai true atau false.`,
        });
      } else {
        spec.mediaRotate = rawVal === 'true';
      }
      continue;
    }

    if (keyLower === PUML_META_KEYS.MEDIA_AUTOPLAY.toLowerCase()) {
      if (rawVal !== 'true' && rawVal !== 'false') {
        errors.push({
          line: lineNo,
          gate: 'nodes_and_attributes',
          message: `Baris ${lineNo}: Atribut mediaAutoPlay pada "${id}" harus bernilai true atau false.`,
        });
      } else {
        spec.mediaAutoPlay = rawVal === 'true';
      }
      continue;
    }

    errors.push({
      line: lineNo,
      gate: 'nodes_and_attributes',
      message: `Baris ${lineNo}: Atribut "${rawKey}" tidak didukung. Gunakan helper, optional, max, disabled, media, mediaKind, mediaOrient, mediaRotate, atau mediaAutoPlay.`,
    });
  }

  return { id, spec };
}

/**
 * Parses a single `source --> target` or `source --> target : label` edge line.
 */
export function parseArrowLine(
  lineText: string,
  lineNo: number,
  errors: PumlConstraintError[],
): RawArrow | null {
  const arrowMatch = /^(\[\*\]|[a-z][a-z0-9_]*)\s*-->\s*(\[\*\]|[a-z][a-z0-9_]*)(?:\s*:\s*(.+))?$/.exec(
    lineText,
  );
  if (!arrowMatch) {
    errors.push({
      line: lineNo,
      gate: 'edges_and_dag',
      message: `Baris ${lineNo}: Format transisi tidak valid. Gunakan "<id> --> <target>" atau "<id> --> <target> : Label".`,
    });
    return null;
  }

  const source = arrowMatch[1]!;
  const target = arrowMatch[2]!;
  const label = arrowMatch[3]?.trim();

  if (label && label.length > INTERVIEW_FIELD_LIMITS.BRANCH_LABEL_MAX) {
    errors.push({
      line: lineNo,
      gate: 'nodes_and_attributes',
      message: `Baris ${lineNo}: Label cabang "${label}" melebihi ${INTERVIEW_FIELD_LIMITS.BRANCH_LABEL_MAX} karakter.`,
    });
    return null;
  }

  return { line: lineNo, source, target, ...(label ? { label } : {}) };
}
