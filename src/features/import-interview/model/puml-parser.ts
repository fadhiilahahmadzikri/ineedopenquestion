import { INTERVIEW_FIELD_LIMITS, normalizePromptMediaConfig } from '@/entities/interview';
import { err, ok, type Result } from '@/shared/lib/result';
import { END_NODE_ID } from './builder';
import {
  PUML_FIELD_BOUNDS_DOC,
  PUML_FORBIDDEN_LINE_PATTERNS,
  PUML_KEYWORDS,
  PUML_STEREOTYPES,
  type ParsedPumlInterview,
  type PumlConstraintError,
  type PumlParsedQuestion,
} from './puml-contract';
import {
  parseArrowLine,
  parseMetaLine,
  parseStateDeclaration,
  type RawArrow,
  type RawMetaSpec,
  type RawStateDecl,
} from './puml-line-parsers';

/**
 * Strictly parses canonical Open-Question PlantUML text, rejecting unsupported legacy syntax,
 * missing/duplicate IDs, bad metadata attributes, and invalid branch counts with exact lines.
 */
export function parsePumlStrict(
  rawText: string,
): Result<ParsedPumlInterview, PumlConstraintError[]> {
  const lines = rawText.replace(/\r\n?/g, '\n').split('\n');
  const errors: PumlConstraintError[] = [];

  let startUmlCount = 0;
  let endUmlCount = 0;
  let insideBlock = false;
  let title: string | undefined;

  const states: RawStateDecl[] = [];
  const stateById = new Map<string, RawStateDecl>();
  const metaById = new Map<string, { line: number; spec: RawMetaSpec }>();
  const arrows: RawArrow[] = [];

  lines.forEach((rawLine, zeroIdx) => {
    const lineNo = zeroIdx + 1;
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("'")) return;

    const forbidden = PUML_FORBIDDEN_LINE_PATTERNS.find((entry) => entry.pattern.test(trimmed));
    if (forbidden) {
      errors.push({
        line: lineNo,
        gate: 'envelope',
        message: `Baris ${lineNo}: ${forbidden.label} tidak diizinkan dalam tata bahasa PUML wawancara.`,
      });
      return;
    }

    if (/^@startuml(?:\s+[A-Za-z0-9_.-]+)?$/.test(trimmed)) {
      startUmlCount += 1;
      if (startUmlCount > 1) {
        errors.push({
          line: lineNo,
          gate: 'envelope',
          message: `Baris ${lineNo}: Ditemukan lebih dari satu blok @startuml. Sisakan satu diagram utuh.`,
        });
      }
      insideBlock = true;
      return;
    }

    if (trimmed === PUML_KEYWORDS.ENDUML) {
      endUmlCount += 1;
      if (!insideBlock) {
        errors.push({
          line: lineNo,
          gate: 'envelope',
          message: `Baris ${lineNo}: @enduml muncul tanpa @startuml pembuka.`,
        });
      }
      insideBlock = false;
      return;
    }

    if (!insideBlock) {
      errors.push({
        line: lineNo,
        gate: 'envelope',
        message: `Baris ${lineNo}: Teks berada di luar blok @startuml ... @enduml.`,
      });
      return;
    }

    if (trimmed.toLowerCase().startsWith(PUML_KEYWORDS.TITLE_PREFIX)) {
      const nextTitle = trimmed.slice(PUML_KEYWORDS.TITLE_PREFIX.length).trim();
      if (nextTitle.length > INTERVIEW_FIELD_LIMITS.TITLE_MAX) {
        errors.push({
          line: lineNo,
          gate: 'nodes_and_attributes',
          message: `Baris ${lineNo}: Judul melebihi batas ${INTERVIEW_FIELD_LIMITS.TITLE_MAX} karakter.`,
        });
      } else if (nextTitle) {
        title = nextTitle;
      }
      return;
    }

    if (trimmed.startsWith(PUML_KEYWORDS.STATE_PREFIX)) {
      const decl = parseStateDeclaration(trimmed, lineNo, errors);
      if (!decl) return;
      const dup = stateById.get(decl.id);
      if (dup) {
        errors.push({
          line: lineNo,
          gate: 'nodes_and_attributes',
          message: `Baris ${lineNo}: ID "${decl.id}" duplikat (sudah dideklarasikan di baris ${dup.line}).`,
        });
        return;
      }
      stateById.set(decl.id, decl);
      states.push(decl);
      return;
    }

    const colonIdx = trimmed.indexOf(':');
    const arrowIdx = trimmed.indexOf(PUML_KEYWORDS.ARROW);
    if (arrowIdx !== -1 && (colonIdx === -1 || arrowIdx < colonIdx)) {
      const arrow = parseArrowLine(trimmed, lineNo, errors);
      if (arrow) arrows.push(arrow);
      return;
    }

    if (colonIdx !== -1) {
      const meta = parseMetaLine(trimmed, lineNo, errors);
      if (meta) {
        const existing = metaById.get(meta.id);
        metaById.set(meta.id, {
          line: lineNo,
          spec: { ...existing?.spec, ...meta.spec },
        });
        return;
      }
    }

    errors.push({
      line: lineNo,
      gate: 'envelope',
      message: `Baris ${lineNo}: Baris "${trimmed.slice(0, 48)}" tidak sesuai sintaks PUML wawancara.`,
    });
  });

  if (startUmlCount === 0) {
    errors.push({
      line: 1,
      gate: 'envelope',
      message: `Header wajib "${PUML_KEYWORDS.STARTUML}" tidak ditemukan.`,
    });
  }
  if (endUmlCount === 0 || insideBlock) {
    errors.push({
      line: lines.length,
      gate: 'envelope',
      message: `Penutup wajib "${PUML_KEYWORDS.ENDUML}" tidak ditemukan atau tidak berpasangan.`,
    });
  }

  if (states.length === 0 && errors.every((e) => e.gate !== 'nodes_and_attributes')) {
    errors.push({
      line: 1,
      gate: 'nodes_and_attributes',
      message: 'Minimal harus ada 1 pertanyaan bertipe <<open>> atau <<binary>>.',
    });
  }

  if (states.length > PUML_FIELD_BOUNDS_DOC.QUESTIONS_MAX) {
    errors.push({
      line: 1,
      gate: 'nodes_and_attributes',
      message: `Jumlah pertanyaan (${states.length}) melebihi batas maksimal ${PUML_FIELD_BOUNDS_DOC.QUESTIONS_MAX}.`,
    });
  }

  for (const [id, entry] of metaById.entries()) {
    const owner = stateById.get(id);
    if (!owner) {
      errors.push({
        line: entry.line,
        gate: 'nodes_and_attributes',
        message: `Baris ${entry.line}: Atribut merujuk ID "${id}" yang tidak dideklarasikan dengan "state ... as ${id}".`,
      });
      continue;
    }
    if (
      owner.stereotype === PUML_STEREOTYPES.BINARY &&
      (entry.spec.optional !== undefined || entry.spec.maxAnswerSeconds !== undefined)
    ) {
      errors.push({
        line: entry.line,
        gate: 'nodes_and_attributes',
        message: `Baris ${entry.line}: Atribut optional/max hanya berlaku untuk pertanyaan <<open>>, bukan <<binary>> "${id}".`,
      });
    }
    if (
      !entry.spec.mediaUrl &&
      (entry.spec.mediaKind !== undefined ||
        entry.spec.mediaOrientation !== undefined ||
        entry.spec.mediaRotate !== undefined ||
        entry.spec.mediaAutoPlay !== undefined)
    ) {
      errors.push({
        line: entry.line,
        gate: 'nodes_and_attributes',
        message: `Baris ${entry.line}: Atribut mediaKind/mediaOrient/mediaRotate/mediaAutoPlay pada "${id}" memerlukan media=<url>.`,
      });
    }
  }

  const startArrows = arrows.filter((a) => a.source === PUML_KEYWORDS.TERMINAL_NODE);
  let resolvedStartId = '';
  if (startArrows.length === 0) {
    errors.push({
      line: 1,
      gate: 'edges_and_dag',
      message: `Titik awal wajib "${PUML_KEYWORDS.TERMINAL_NODE} ${PUML_KEYWORDS.ARROW} <id_pertanyaan>" belum ditentukan.`,
    });
  } else if (startArrows.length > 1) {
    errors.push({
      line: startArrows[1]!.line,
      gate: 'edges_and_dag',
      message: `Baris ${startArrows[1]!.line}: Hanya boleh ada tepat 1 garis awal dari [*].`,
    });
  } else {
    const startTarget = startArrows[0]!.target;
    if (startTarget === PUML_KEYWORDS.TERMINAL_NODE) {
      errors.push({
        line: startArrows[0]!.line,
        gate: 'edges_and_dag',
        message: `Baris ${startArrows[0]!.line}: [*] tidak boleh langsung mengarah ke [*].`,
      });
    } else if (!stateById.has(startTarget)) {
      errors.push({
        line: startArrows[0]!.line,
        gate: 'edges_and_dag',
        message: `Baris ${startArrows[0]!.line}: Target awal "${startTarget}" belum dideklarasikan.`,
      });
    } else {
      resolvedStartId = startTarget;
    }
  }

  const outgoingById = new Map<string, RawArrow[]>();
  for (const arrow of arrows) {
    if (arrow.source === PUML_KEYWORDS.TERMINAL_NODE) continue;
    if (!stateById.has(arrow.source)) {
      errors.push({
        line: arrow.line,
        gate: 'edges_and_dag',
        message: `Baris ${arrow.line}: ID sumber "${arrow.source}" belum dideklarasikan.`,
      });
      continue;
    }
    if (arrow.target !== PUML_KEYWORDS.TERMINAL_NODE && !stateById.has(arrow.target)) {
      errors.push({
        line: arrow.line,
        gate: 'edges_and_dag',
        message: `Baris ${arrow.line}: ID tujuan "${arrow.target}" belum dideklarasikan.`,
      });
      continue;
    }
    const list = outgoingById.get(arrow.source) ?? [];
    list.push(arrow);
    outgoingById.set(arrow.source, list);
  }

  const questions: PumlParsedQuestion[] = [];
  for (const decl of states) {
    const meta = metaById.get(decl.id)?.spec ?? {};
    const out = outgoingById.get(decl.id) ?? [];
    const promptMedia = meta.mediaUrl
      ? normalizePromptMediaConfig({
          url: meta.mediaUrl,
          kind: meta.mediaKind,
          orientation: meta.mediaOrientation,
          autoRotate: meta.mediaRotate,
          autoPlayAfterAudio: meta.mediaAutoPlay,
        })
      : undefined;

    if (decl.stereotype === PUML_STEREOTYPES.OPEN) {
      if (out.length !== 1) {
        errors.push({
          line: decl.line,
          gate: 'edges_and_dag',
          message: `Baris ${decl.line}: Pertanyaan <<open>> "${decl.id}" harus memiliki tepat 1 panah keluar (ditemukan ${out.length}).`,
        });
        continue;
      }
      const edge = out[0]!;
      if (edge.label) {
        errors.push({
          line: edge.line,
          gate: 'edges_and_dag',
          message: `Baris ${edge.line}: Pertanyaan <<open>> "${decl.id}" tidak memakai label cabang ": ${edge.label}".`,
        });
        continue;
      }
      questions.push({
        id: decl.id,
        type: 'open',
        prompt: decl.prompt,
        helper: meta.helper ?? '',
        disabled: Boolean(meta.disabled),
        ...(promptMedia ? { promptMedia } : {}),
        optional: Boolean(meta.optional),
        ...(meta.maxAnswerSeconds !== undefined ? { maxAnswerSeconds: meta.maxAnswerSeconds } : {}),
        next: edge.target === PUML_KEYWORDS.TERMINAL_NODE ? END_NODE_ID : edge.target,
      });
      continue;
    }

    if (out.length !== 2) {
      errors.push({
        line: decl.line,
        gate: 'edges_and_dag',
        message: `Baris ${decl.line}: Pertanyaan <<binary>> "${decl.id}" harus memiliki tepat 2 cabang keluar berlabel (ditemukan ${out.length}).`,
      });
      continue;
    }

    const [firstEdge, secondEdge] = out as [RawArrow, RawArrow];
    if (!firstEdge.label || !secondEdge.label) {
      errors.push({
        line: !firstEdge.label ? firstEdge.line : secondEdge.line,
        gate: 'edges_and_dag',
        message: `Baris ${!firstEdge.label ? firstEdge.line : secondEdge.line}: Kedua cabang pertanyaan <<binary>> "${decl.id}" wajib diberi label (contoh: "${decl.id} --> target : Ya").`,
      });
      continue;
    }

    questions.push({
      id: decl.id,
      type: 'binary',
      prompt: decl.prompt,
      helper: meta.helper ?? '',
      disabled: Boolean(meta.disabled),
      ...(promptMedia ? { promptMedia } : {}),
      positiveLabel: firstEdge.label,
      positiveNext:
        firstEdge.target === PUML_KEYWORDS.TERMINAL_NODE ? END_NODE_ID : firstEdge.target,
      negativeLabel: secondEdge.label,
      negativeNext:
        secondEdge.target === PUML_KEYWORDS.TERMINAL_NODE ? END_NODE_ID : secondEdge.target,
    });
  }

  if (errors.length > 0 || !resolvedStartId) {
    return err(errors);
  }

  return ok({
    ...(title ? { title } : {}),
    startId: resolvedStartId,
    questions,
  });
}
