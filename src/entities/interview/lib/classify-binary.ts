export interface BinaryLexicon {
  positive: string[];
  negative: string[];
  negators: string[];
}

export type Classification =
  | { kind: 'match'; polarity: 'positive' | 'negative'; matched: string[] }
  | { kind: 'ambiguous'; reason: 'no_match' | 'conflict' };

interface Hit {
  polarity: 'positive' | 'negative';
  start: number;
  len: number;
  phrase: string;
}

export function normalizeTranscript(input: string): string {
  return input
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^\p{L}\p{N}\s']/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function classifyBinary(transcript: string, lex: BinaryLexicon): Classification {
  const normalized = normalizeTranscript(transcript);
  if (!normalized) {
    return { kind: 'ambiguous', reason: 'no_match' };
  }

  const tokens = normalized.split(' ').filter(Boolean);
  const phrases = [
    ...lex.positive.map((p) => ({
      words: normalizeTranscript(p).split(' ').filter(Boolean),
      polarity: 'positive' as const,
    })),
    ...lex.negative.map((p) => ({
      words: normalizeTranscript(p).split(' ').filter(Boolean),
      polarity: 'negative' as const,
    })),
  ]
    .filter((p) => p.words.length > 0)
    .sort((a, b) => b.words.length - a.words.length);

  const used = new Array<boolean>(tokens.length).fill(false);
  const rawHits: Hit[] = [];

  for (const { words, polarity } of phrases) {
    for (let i = 0; i + words.length <= tokens.length; i++) {
      if (used.slice(i, i + words.length).some(Boolean)) continue;
      if (words.every((word, idx) => tokens[i + idx] === word)) {
        for (let idx = 0; idx < words.length; idx++) {
          used[i + idx] = true;
        }
        rawHits.push({
          polarity,
          start: i,
          len: words.length,
          phrase: words.join(' '),
        });
      }
    }
  }

  // Sort left-to-right so single-token negators always precede their target positive hit.
  rawHits.sort((a, b) => a.start - b.start);

  const negators = new Set(lex.negators.map(normalizeTranscript).filter(Boolean));
  const merged: Hit[] = [];

  for (const hit of rawHits) {
    if (hit.polarity !== 'positive') {
      merged.push(hit);
      continue;
    }

    const prev = merged[merged.length - 1];
    if (
      prev &&
      prev.polarity === 'negative' &&
      prev.len === 1 &&
      prev.start + prev.len === hit.start &&
      negators.has(prev.phrase)
    ) {
      merged.pop();
      merged.push({
        polarity: 'negative',
        start: prev.start,
        len: prev.len + hit.len,
        phrase: `${prev.phrase} ${hit.phrase}`,
      });
    } else {
      merged.push(hit);
    }
  }

  const posHits = merged.filter((h) => h.polarity === 'positive');
  const negHits = merged.filter((h) => h.polarity === 'negative');

  if (posHits.length > 0 && negHits.length === 0) {
    return { kind: 'match', polarity: 'positive', matched: posHits.map((h) => h.phrase) };
  }
  if (negHits.length > 0 && posHits.length === 0) {
    return { kind: 'match', polarity: 'negative', matched: negHits.map((h) => h.phrase) };
  }
  return {
    kind: 'ambiguous',
    reason: posHits.length > 0 && negHits.length > 0 ? 'conflict' : 'no_match',
  };
}
