import type { $ZodIssue } from 'zod/v4/core';

export interface ZodIssueItem {
  path: string;
  message: string;
}

const DEFAULT_ENGLISH_ZOD_PREFIXES = [
  'Too small:',
  'Too big:',
  'Invalid input',
  'Invalid option',
  'Invalid key',
  'Invalid element',
  'Unrecognized key',
  'Invalid string',
  'Invalid URL',
  'Invalid email',
  'Invalid UUID',
  'Invalid IP',
  'Invalid date',
  'Invalid time',
  'Invalid datetime',
];

function isDefaultEnglishMessage(message: string): boolean {
  return DEFAULT_ENGLISH_ZOD_PREFIXES.some((prefix) => message.startsWith(prefix));
}

function formatTooSmallIssue(issue: Extract<$ZodIssue, { code: 'too_small' }>): string {
  const min = String(issue.minimum);
  if (issue.origin === 'string') {
    return issue.minimum === 1 ? 'Wajib diisi.' : `Minimal ${min} karakter.`;
  }
  if (issue.origin === 'array' || issue.origin === 'set') {
    return `Minimal pilih atau isi ${min} item.`;
  }
  if (issue.origin === 'number' || issue.origin === 'int' || issue.origin === 'bigint') {
    return issue.inclusive === false
      ? `Nilai harus lebih besar dari ${min}.`
      : `Nilai minimal ${min}.`;
  }
  return `Nilai minimal ${min}.`;
}

function formatTooBigIssue(issue: Extract<$ZodIssue, { code: 'too_big' }>): string {
  const max = String(issue.maximum);
  if (issue.origin === 'string') {
    return `Maksimal ${max} karakter.`;
  }
  if (issue.origin === 'array' || issue.origin === 'set') {
    return `Maksimal ${max} item.`;
  }
  if (issue.origin === 'number' || issue.origin === 'int' || issue.origin === 'bigint') {
    return issue.inclusive === false
      ? `Nilai harus lebih kecil dari ${max}.`
      : `Nilai maksimal ${max}.`;
  }
  return `Nilai maksimal ${max}.`;
}

function formatInvalidTypeIssue(issue: Extract<$ZodIssue, { code: 'invalid_type' }>): string {
  if (
    issue.input === undefined ||
    issue.input === null ||
    (typeof issue.input === 'number' && Number.isNaN(issue.input))
  ) {
    return 'Wajib diisi.';
  }
  if (issue.expected === 'number' || issue.expected === 'int') {
    return 'Harus berupa angka yang valid.';
  }
  if (issue.expected === 'boolean') {
    return 'Pilihan harus berupa ya atau tidak.';
  }
  if (issue.expected === 'array') {
    return 'Harus berupa daftar data yang valid.';
  }
  if (issue.expected === 'object') {
    return 'Struktur data tidak sesuai.';
  }
  return 'Isian tidak sesuai format yang diharapkan.';
}

function formatInvalidFormatIssue(
  issue: Extract<$ZodIssue, { code: 'invalid_format' }>,
): string {
  if (issue.format === 'url') {
    return 'URL tidak valid. Awali dengan https:// atau http://.';
  }
  if (issue.format === 'email') {
    return 'Format alamat email tidak valid.';
  }
  if (issue.format === 'uuid') {
    return 'Format pengenal (UUID) tidak valid.';
  }
  if (issue.format === 'regex') {
    return 'Format isian tidak sesuai ketentuan.';
  }
  return 'Format teks tidak valid.';
}

/** Converts any Zod v4 issue into a concise Indonesian validation message. */
export function formatZodIssueId(issue: $ZodIssue): string {
  if (issue.message && !isDefaultEnglishMessage(issue.message)) {
    return issue.message;
  }

  switch (issue.code) {
    case 'too_small':
      return formatTooSmallIssue(issue);
    case 'too_big':
      return formatTooBigIssue(issue);
    case 'invalid_type':
      return formatInvalidTypeIssue(issue);
    case 'invalid_format':
      return formatInvalidFormatIssue(issue);
    case 'invalid_value':
      return 'Nilai yang dipilih tidak valid.';
    case 'not_multiple_of':
      return `Nilai harus kelipatan ${issue.divisor}.`;
    case 'unrecognized_keys':
      return `Terdapat kolom yang tidak dikenali (${issue.keys.join(', ')}).`;
    case 'invalid_union':
      return 'Isian tidak sesuai dengan format yang valid.';
    default:
      return 'Input tidak valid.';
  }
}

export function formatZodPath(path: readonly PropertyKey[]): string {
  return path.length > 0 ? path.map(String).join('.') : '_form';
}

export function extractZodIssuesId(issues: readonly $ZodIssue[]): ZodIssueItem[] {
  return issues.map((issue) => ({
    path: formatZodPath(issue.path),
    message: formatZodIssueId(issue),
  }));
}
