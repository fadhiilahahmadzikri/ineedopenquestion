import { z } from 'zod';
import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';

export const QUESTION_NODE_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
export const FLOWCHART_NODE_SHAPES = ['rectangle', 'diamond', 'pill'] as const;
export const flowchartNodeShapeSchema = z.enum(FLOWCHART_NODE_SHAPES);
export type FlowchartNodeShape = z.infer<typeof flowchartNodeShapeSchema>;

export const flowchartEdgeColorsSchema = z.strictObject({
  start: z
    .string()
    .regex(QUESTION_NODE_COLOR_REGEX, 'Warna panah mulai harus format hex #RRGGBB.')
    .optional(),
  next: z
    .string()
    .regex(QUESTION_NODE_COLOR_REGEX, 'Warna panah lanjut harus format hex #RRGGBB.')
    .optional(),
  positiveNext: z
    .string()
    .regex(QUESTION_NODE_COLOR_REGEX, 'Warna cabang positif harus format hex #RRGGBB.')
    .optional(),
  negativeNext: z
    .string()
    .regex(QUESTION_NODE_COLOR_REGEX, 'Warna cabang negatif harus format hex #RRGGBB.')
    .optional(),
  disabled: z
    .string()
    .regex(QUESTION_NODE_COLOR_REGEX, 'Warna panah nonaktif harus format hex #RRGGBB.')
    .optional(),
});

export const FLOWCHART_ORIENTATIONS = ['horizontal', 'vertical'] as const;
export const FLOWCHART_ARROW_STYLES = ['orthogonal', 'curved', 'straight'] as const;
export const FLOWCHART_EDGE_PATTERNS = ['dashed', 'solid'] as const;

export const flowchartOrientationSchema = z.enum(FLOWCHART_ORIENTATIONS);
export const flowchartArrowStyleSchema = z.enum(FLOWCHART_ARROW_STYLES);
export const flowchartEdgePatternSchema = z.enum(FLOWCHART_EDGE_PATTERNS);

export const flowchartNodePointSchema = z.strictObject({
  x: z.number().finite(),
  y: z.number().finite(),
});

export function buildFlowchartSettingsSchema(qidMaxLength: number) {
  return z.strictObject({
    edgeColors: flowchartEdgeColorsSchema.optional(),
    orientation: flowchartOrientationSchema.optional(),
    arrowStyle: flowchartArrowStyleSchema.optional(),
    edgePattern: flowchartEdgePatternSchema.optional(),
    animateEdges: z.boolean().optional(),
    edgeHighlightWidth: z
      .number()
      .min(
        FLOWCHART_SIMULATION_CONFIG.HIGHLIGHT_WIDTH_MIN_PX,
        `Ketebalan highlight minimal ${FLOWCHART_SIMULATION_CONFIG.HIGHLIGHT_WIDTH_MIN_PX} px.`,
      )
      .max(
        FLOWCHART_SIMULATION_CONFIG.HIGHLIGHT_WIDTH_MAX_PX,
        `Ketebalan highlight maksimal ${FLOWCHART_SIMULATION_CONFIG.HIGHLIGHT_WIDTH_MAX_PX} px.`,
      )
      .optional(),
    positions: z.record(z.string().min(1).max(qidMaxLength), flowchartNodePointSchema).optional(),
  });
}

export type FlowchartOrientation = z.infer<typeof flowchartOrientationSchema>;
export type FlowchartArrowStyle = z.infer<typeof flowchartArrowStyleSchema>;
export type FlowchartEdgePattern = z.infer<typeof flowchartEdgePatternSchema>;
export type FlowchartNodePositions = Record<string, { x: number; y: number }>;
export type FlowchartEdgeColorKey = 'start' | 'next' | 'positiveNext' | 'negativeNext' | 'disabled';
export type FlowchartEdgeColorsConfig = z.infer<typeof flowchartEdgeColorsSchema>;
