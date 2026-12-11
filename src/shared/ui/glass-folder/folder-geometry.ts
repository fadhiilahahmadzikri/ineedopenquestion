import type { FolderFile, GlassFolderLabels } from './types';

export const FOLDER_W = 340;
export const FOLDER_H = 272;
export const FOLDER_HEADROOM = 54;
export const FOLDER_FRONT_TOP = 74;
export const FOLDER_FRONT_H = FOLDER_H - FOLDER_FRONT_TOP;
export const FOLDER_SHEET_W = 272;
export const FOLDER_SHEET_H = 184;
export const MAX_VISIBLE_SHEETS = 4;
export const EMPTY_FOLDER_FILES: FolderFile[] = [];

export const FOLDER_BACK_PATH =
  'M0 56A22 22 0 0 1 22 34L146 34C170 34 172 0 198 0L318 0A22 22 0 0 1 340 22L340 250A22 22 0 0 1 318 272L22 272A22 22 0 0 1 0 250Z';

export const FOLDER_FRONT_PATH =
  `M0 22A22 22 0 0 1 22 0L118 0C144 0 146 32 172 32L318 32A22 22 0 0 1 340 54L340 ${FOLDER_FRONT_H - 22}` +
  `A22 22 0 0 1 318 ${FOLDER_FRONT_H}L22 ${FOLDER_FRONT_H}A22 22 0 0 1 0 ${FOLDER_FRONT_H - 22}Z`;

function buildSvgMaskDataUri(width: number, height: number, pathD: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><path d="${pathD}" fill="white"/></svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
}

export const FOLDER_BACK_MASK = buildSvgMaskDataUri(FOLDER_W, FOLDER_H, FOLDER_BACK_PATH);
export const FOLDER_FRONT_MASK = buildSvgMaskDataUri(FOLDER_W, FOLDER_FRONT_H, FOLDER_FRONT_PATH);

export const DEFAULT_FOLDER_LABELS: GlassFolderLabels = {
  openVerb: 'Open',
  closeVerb: 'Close',
  contentsSuffix: 'contents',
  menuSuffix: 'options',
  itemSingular: 'item',
  itemPlural: 'items',
  emptyLabel: 'Empty folder',
  untitledPrefix: 'Untitled',
  justNow: 'Just now',
  openMenuLabel: 'Open folder',
  closeMenuLabel: 'Close folder',
  addLabelPrefix: 'Add item to',
  moreLabelPrefix: 'More options for',
  linkActionLabelPrefix: 'View all in',
};

export interface KeyedFolderFile {
  id: string;
  file: FolderFile;
}

export function areFolderFilesEqual(a: FolderFile[], b: FolderFile[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const fa = a[i];
    const fb = b[i];
    if (!fa || !fb) return false;
    if (
      fa.name !== fb.name ||
      fa.meta !== fb.meta ||
      fa.href !== fb.href ||
      fa.image !== fb.image ||
      fa.art !== fb.art
    ) {
      return false;
    }
  }
  return true;
}

export function toKeyedFiles(items: FolderFile[], prefix = 'ext'): KeyedFolderFile[] {
  return items.map((file, idx) => ({
    id: `${prefix}-${idx}-${file.href ?? file.name}`,
    file,
  }));
}

export function isInternalHref(href: string): boolean {
  return href.startsWith('/') && !href.startsWith('//');
}
