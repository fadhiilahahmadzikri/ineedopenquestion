'use client';

import * as React from 'react';
import Link from 'next/link';
import { cn } from '@/shared/lib/utils';
import { ArtCanvas } from './ArtCanvas';
import { FolderCornerAction } from './FolderCornerAction';
import { FolderSheets } from './FolderSheets';
import {
  areFolderFilesEqual,
  DEFAULT_FOLDER_LABELS,
  EMPTY_FOLDER_FILES,
  FOLDER_BACK_MASK,
  FOLDER_BACK_PATH,
  FOLDER_FRONT_H,
  FOLDER_FRONT_MASK,
  FOLDER_FRONT_PATH,
  FOLDER_H,
  FOLDER_HEADROOM,
  FOLDER_W,
  isInternalHref,
  MAX_VISIBLE_SHEETS,
  toKeyedFiles,
  type KeyedFolderFile,
} from './folder-geometry';
import './glass-folder-tokens.css';
import './glass-folder-sheets.css';
import './glass-folder.css';
import type { FolderFile, GlassFolderProps } from './types';
import { useFolderInteractions } from './use-folder-interactions';

/**
 * Theme-agnostic 3-layer frosted glass folder displaying real items as interactive
 * fanned sheets with SVG-masked glass layers, hover or click expansion, and light/dark auto-tinting.
 */
export function GlassFolder({
  label = 'Folder',
  meta,
  tone = 'auto',
  art = 'none',
  seed = 3,
  image,
  files: initialFiles = EMPTY_FOLDER_FILES,
  action = 'none',
  actionHref,
  actionLabel,
  onAdd,
  onFilesChange,
  menu = [],
  labelPlacement = 'bottom-left',
  openMode = 'click',
  href,
  cornerSlot,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  onFileSelect,
  width = 340,
  appear = false,
  appearDelay = 0,
  respectReducedMotion = false,
  labels: labelOverrides,
  className,
  style,
}: GlassFolderProps) {
  const uid = React.useId().replace(/:/g, '');
  const resolvedLabels = React.useMemo(
    () => ({ ...DEFAULT_FOLDER_LABELS, ...labelOverrides }),
    [labelOverrides],
  );

  const rootRef = React.useRef<HTMLDivElement>(null);
  const filesRef = React.useRef<HTMLDivElement>(null);
  const hitRef = React.useRef<HTMLButtonElement | HTMLAnchorElement>(null);
  const keyRef = React.useRef<HTMLButtonElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);
  const addSeqRef = React.useRef(0);

  const [prevFilesProp, setPrevFilesProp] = React.useState(initialFiles);
  const [keyedFiles, setKeyedFiles] = React.useState<KeyedFolderFile[]>(() =>
    toKeyedFiles(initialFiles),
  );
  if (!areFolderFilesEqual(initialFiles, prevFilesProp)) {
    setPrevFilesProp(initialFiles);
    setKeyedFiles(toKeyedFiles(initialFiles));
  }

  const [droppedId, setDroppedId] = React.useState<string | null>(null);
  const [bump, setBump] = React.useState(0);
  const [openState, setOpenState] = React.useState(defaultOpen);
  const [hoverOpen, setHoverOpen] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);

  const open = openMode === 'hover' ? Boolean(openProp ?? hoverOpen) : (openProp ?? openState);
  const setOpen = React.useCallback(
    (next: boolean) => {
      if (openMode === 'click' && openProp === undefined) {
        setOpenState(next);
      }
      onOpenChange?.(next);
    },
    [openMode, openProp, onOpenChange],
  );

  const handleHoverOpenChange = React.useCallback(
    (next: boolean) => {
      if (openMode !== 'hover') return;
      setHoverOpen(next);
      if (openProp === undefined) {
        onOpenChange?.(next);
      }
    },
    [openMode, openProp, onOpenChange],
  );

  const containerMaxWidth = useFolderInteractions({
    rootRef,
    filesRef,
    hitRef,
    keyRef,
    menuRef,
    openMode,
    open,
    setOpen,
    onHoverOpenChange: handleHoverOpenChange,
    menuOpen,
    setMenuOpen,
    appear,
    appearDelay,
  });

  const effectiveWidth =
    containerMaxWidth !== null ? Math.max(200, Math.min(width, containerMaxWidth)) : width;
  const k = effectiveWidth / FOLDER_W;
  const dpr =
    typeof window === 'undefined' ? 1 : Math.min(1.5, Math.max(1, window.devicePixelRatio || 1));
  const density = dpr * k;

  const addFile = () => {
    const currentFiles = keyedFiles.map((entry) => entry.file);
    const made = onAdd?.(currentFiles);
    const file: FolderFile = made || {
      name: `${resolvedLabels.untitledPrefix} ${currentFiles.length + 1}`,
      meta: resolvedLabels.justNow,
    };
    const id = `added-${addSeqRef.current++}`;
    const nextEntries = [...keyedFiles, { id, file }];
    setKeyedFiles(nextEntries);
    setDroppedId(id);
    setBump((b) => b + 1);
    onFilesChange?.(nextEntries.map((entry) => entry.file));
  };

  const startIndex = Math.max(0, keyedFiles.length - MAX_VISIBLE_SHEETS);
  const visible = keyedFiles.slice(startIndex);
  const count = keyedFiles.length;
  const countUnit = count === 1 ? resolvedLabels.itemSingular : resolvedLabels.itemPlural;
  const metaLine = meta ?? (count === 0 ? resolvedLabels.emptyLabel : `${count} ${countUnit}`);
  const hitAriaLabel = href
    ? `${label}, ${metaLine}`
    : `${open ? resolvedLabels.closeVerb : resolvedLabels.openVerb} ${label}, ${metaLine}`;
  const filesListId = `gf-files-${uid}`;
  const menuId = `gf-menu-${uid}`;

  const backMaskStyle: React.CSSProperties = {
    WebkitMaskImage: FOLDER_BACK_MASK,
    maskImage: FOLDER_BACK_MASK,
  };
  const frontMaskStyle: React.CSSProperties = {
    WebkitMaskImage: FOLDER_FRONT_MASK,
    maskImage: FOLDER_FRONT_MASK,
  };

  return (
    <div
      ref={rootRef}
      data-slot="glass-folder"
      className={cn('gf-root', className)}
      data-tone={tone}
      data-open-mode={openMode}
      data-open={open ? 'true' : undefined}
      data-entered={!appear ? 'true' : undefined}
      data-respect-reduced-motion={respectReducedMotion ? 'true' : undefined}
      data-place={labelPlacement}
      style={{ width: effectiveWidth, height: (FOLDER_H + FOLDER_HEADROOM) * k, ...style }}
    >
      <div
        className="gf-stage"
        style={{ transform: `translateY(${FOLDER_HEADROOM * k}px) scale(${k})` }}
      >
        <div className="gf-tilt">
          <div className="gf-shadow" aria-hidden="true" />

          <div className="gf-back" style={backMaskStyle} aria-hidden="true">
            {image ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                className="gf-art"
                src={image}
                alt=""
                width={FOLDER_W + 24}
                height={FOLDER_H + 24}
                draggable={false}
              />
            ) : art !== 'none' ? (
              <ArtCanvas
                className="gf-art"
                art={art}
                seed={seed}
                w={FOLDER_W + 24}
                h={FOLDER_H + 24}
                density={density}
                priority={0}
              />
            ) : null}
            <div className="gf-back-sheen" />
          </div>
          <svg
            className="gf-rim gf-back-rim"
            viewBox={`0 0 ${FOLDER_W} ${FOLDER_H}`}
            aria-hidden="true"
          >
            <path d={FOLDER_BACK_PATH} />
          </svg>

          <div key={bump} className={cn('gf-front', bump > 0 && 'gf-front--bump')}>
            <div className="gf-front-glass" style={frontMaskStyle} aria-hidden="true">
              <div className="gf-tint" />
              <div className="gf-spec" />
            </div>
            <svg
              className="gf-rim gf-front-rim"
              viewBox={`0 0 ${FOLDER_W} ${FOLDER_FRONT_H}`}
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={`gf-rim-${uid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="oklch(1 0 0)" stopOpacity="0.95" />
                  <stop offset="0.35" stopColor="lch(100% 0 0)" stopOpacity="0.35" />
                  <stop offset="1" stopColor="oklch(1 0 0)" stopOpacity="0.12" />
                </linearGradient>
              </defs>
              <path d={FOLDER_FRONT_PATH} stroke={`url(#gf-rim-${uid})`} />
            </svg>
            {href ? (
              isInternalHref(href) ? (
                <Link
                  ref={hitRef as React.RefObject<HTMLAnchorElement>}
                  href={href}
                  prefetch={false}
                  className="gf-hit"
                  style={frontMaskStyle}
                  aria-label={hitAriaLabel}
                />
              ) : (
                <a
                  ref={hitRef as React.RefObject<HTMLAnchorElement>}
                  href={href}
                  className="gf-hit"
                  style={frontMaskStyle}
                  aria-label={hitAriaLabel}
                />
              )
            ) : (
              <button
                ref={hitRef as React.RefObject<HTMLButtonElement>}
                type="button"
                className="gf-hit"
                style={frontMaskStyle}
                aria-expanded={open}
                aria-controls={filesListId}
                aria-label={hitAriaLabel}
                onClick={() => {
                  setMenuOpen(false);
                  setOpen(!open);
                }}
              />
            )}
            <div className="gf-label">
              <span className="gf-title">{label}</span>
              <span className="gf-meta" key={metaLine}>
                {metaLine}
              </span>
            </div>
          </div>

          <FolderSheets
            filesRef={filesRef}
            listId={filesListId}
            ariaLabel={`${label} ${resolvedLabels.contentsSuffix}`}
            visible={visible}
            startIndex={startIndex}
            density={density}
            droppedId={droppedId}
            onDropSettled={() => setDroppedId(null)}
            onFileSelect={onFileSelect}
          />

          {cornerSlot ? (
            <div className="gf-key-slot">{cornerSlot}</div>
          ) : (
            <FolderCornerAction
              action={action}
              actionHref={actionHref}
              actionLabel={actionLabel}
              label={label}
              labels={resolvedLabels}
              bump={bump}
              open={open}
              onToggleOpen={() => setOpen(!open)}
              menu={menu}
              menuId={menuId}
              menuOpen={menuOpen}
              setMenuOpen={setMenuOpen}
              keyRef={keyRef}
              menuRef={menuRef}
              onAddFile={addFile}
            />
          )}
        </div>
      </div>
    </div>
  );
}
