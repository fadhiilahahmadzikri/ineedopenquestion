import type { CSSProperties, ReactNode } from 'react';

export type ArtPreset = 'aurora' | 'ember' | 'dusk' | 'glacier' | 'verdant';

export type ArtColorSpace = 'oklch' | 'lch';

export type ArtRecipe = {
  /** `marble` folds layers together; `streak` pulls colors across like long exposure. */
  style: 'marble' | 'streak';
  /** Two or more CSS colors (`oklch(...)`, `lch(...)`, or `#hex`). */
  colors: string[];
  /** Perceptual interpolation space (`oklch` uses OKLab, `lch` uses CIE Lab). */
  colorSpace?: ArtColorSpace;
  /** Pattern scale; smaller numbers produce larger, calmer waves. */
  scale?: number;
  /** Field self-warping intensity. */
  warp?: number;
  /** Flow angle in radians. */
  angle?: number;
  /** Liquid surface specular highlight intensity (0 to 1). */
  gloss?: number;
  /** Dark crease veins along folds (0 to 1). */
  veins?: number;
};

export type FolderArt = ArtPreset | ArtRecipe | 'none';

export type GlassFolderTone = 'auto' | 'light' | 'dark';

export type GlassFolderAction = 'add' | 'more' | 'link' | 'none';

export type GlassFolderOpenMode = 'click' | 'hover';

export type GlassFolderLabelPlacement = 'bottom-left' | 'top-left' | 'top-right';

export type FolderFile = {
  name: string;
  /** Second line of metadata such as session count, size, or timestamp. */
  meta?: string;
  /** Procedural artwork applied to the sheet surface. */
  art?: ArtPreset | ArtRecipe;
  /** Custom thumbnail URL; falls back to document rule lines when both image and art are omitted. */
  image?: string;
  /** Target link rendered when the folder is opened. */
  href?: string;
};

export type FolderMenuItem = {
  label: string;
  onSelect?: () => void;
  href?: string;
  /** Renders with destructive LCH accent text. */
  danger?: boolean;
};

export interface GlassFolderLabels {
  openVerb: string;
  closeVerb: string;
  contentsSuffix: string;
  menuSuffix: string;
  itemSingular: string;
  itemPlural: string;
  emptyLabel: string;
  untitledPrefix: string;
  justNow: string;
  openMenuLabel: string;
  closeMenuLabel: string;
  addLabelPrefix: string;
  moreLabelPrefix: string;
  linkActionLabelPrefix: string;
}

export interface GlassFolderProps {
  label?: string;
  /** Secondary caption. Defaults to the formatted item count. */
  meta?: string;
  /** Surface tone: `auto` follows host `.dark`, `light` forces milk glass, `dark` forces smoked glass. */
  tone?: GlassFolderTone;
  /** Back panel artwork preset, custom recipe, or `none` for clean frosted glass. */
  art?: FolderArt;
  /** Variation seed for procedural artwork layouts. */
  seed?: number;
  /** Custom background artwork image URL overriding procedural `art`. */
  image?: string;
  /** Items displayed inside the folder fan (last 4 visible when opened). */
  files?: FolderFile[];
  /** Corner action button variant: `add`, `more`, `link`, or `none`. */
  action?: GlassFolderAction;
  /** Target destination when `action="link"`. */
  actionHref?: string;
  /** Accessible label for the corner button (overrides generated label when set). */
  actionLabel?: string;
  /** Callback when `action="add"` button is pressed. */
  onAdd?: (files: FolderFile[]) => FolderFile | void;
  /** Emitted when internal file list mutates via `action="add"`. */
  onFilesChange?: (files: FolderFile[]) => void;
  /** Extra items rendered inside the frosted menu when `action="more"`. */
  menu?: FolderMenuItem[];
  /** Folder label alignment on the front frosted panel. */
  labelPlacement?: GlassFolderLabelPlacement;
  /** How the folder fans open: click toggle (default) or immediate hover/focus fan-out. */
  openMode?: GlassFolderOpenMode;
  /** Destination link when clicking the folder front cover (recommended with openMode="hover"). */
  href?: string;
  /** Custom action trigger rendered inside the bottom-right corner slot. */
  cornerSlot?: ReactNode;
  /** Controlled expanded state. */
  open?: boolean;
  /** Initial expanded state for uncontrolled usage. */
  defaultOpen?: boolean;
  /** Callback when open state toggles. */
  onOpenChange?: (open: boolean) => void;
  /** Fired when a fanned sheet item is clicked. */
  onFileSelect?: (file: FolderFile, index: number) => void;
  /** Preferred width in px; scales proportionally down when inside narrower mobile containers. */
  width?: number;
  /** Play entrance assembly when entering viewport. */
  appear?: boolean;
  /** Entrance animation delay in milliseconds. */
  appearDelay?: number;
  /** Honor OS prefers-reduced-motion by disabling transitions (disabled by default when product requires tactile fan animation). */
  respectReducedMotion?: boolean;
  /** Localized accessible & fallback string templates. */
  labels?: Partial<GlassFolderLabels>;
  className?: string;
  style?: CSSProperties;
}
