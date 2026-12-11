'use client';

import * as React from 'react';
import Link from 'next/link';
import { cn } from '@/shared/lib/utils';
import { ArtCanvas } from './ArtCanvas';
import { fanSlot, hashString, rng } from './art-presets';
import {
  FOLDER_SHEET_H,
  FOLDER_SHEET_W,
  isInternalHref,
  type KeyedFolderFile,
} from './folder-geometry';
import type { FolderFile } from './types';

interface FolderSheetsProps {
  filesRef: React.RefObject<HTMLDivElement | null>;
  listId: string;
  ariaLabel: string;
  visible: KeyedFolderFile[];
  startIndex: number;
  density: number;
  droppedId: string | null;
  onDropSettled: () => void;
  onFileSelect?: (file: FolderFile, index: number) => void;
}

export function FolderSheets({
  filesRef,
  listId,
  ariaLabel,
  visible,
  startIndex,
  density,
  droppedId,
  onDropSettled,
  onFileSelect,
}: FolderSheetsProps) {
  return (
    <div ref={filesRef} id={listId} className="gf-files" role="list" aria-label={ariaLabel}>
      {visible.map(({ id, file }, v) => {
        const slot = fanSlot(v, visible.length);
        const jitter = rng(hashString(file.name) + v + startIndex);
        const picture = Boolean(file.art || file.image);
        const inner = (
          <>
            {picture ? (
              file.image ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  className="gf-sheet-art"
                  src={file.image}
                  alt=""
                  width={FOLDER_SHEET_W}
                  height={FOLDER_SHEET_H}
                  draggable={false}
                />
              ) : (
                <ArtCanvas
                  className="gf-sheet-art"
                  art={file.art as NonNullable<FolderFile['art']>}
                  seed={hashString(file.name) % 997}
                  w={FOLDER_SHEET_W}
                  h={FOLDER_SHEET_H}
                  density={Math.min(density, 1.25)}
                  priority={1}
                />
              )
            ) : (
              <span className="gf-lines" aria-hidden="true">
                <i style={{ width: '86%' }} />
                <i style={{ width: '92%' }} />
                <i style={{ width: '64%' }} />
                <i style={{ width: '88%' }} />
                <i style={{ width: '42%' }} />
              </span>
            )}
            <span className="gf-sheet-head">
              <span className="gf-sheet-name">{file.name}</span>
              {file.meta ? <span className="gf-sheet-meta">{file.meta}</span> : null}
            </span>
          </>
        );
        const sheetProps = {
          className: cn(
            'gf-sheet',
            picture && 'gf-sheet--art',
            id === droppedId && 'gf-sheet--drop',
          ),
          style: {
            '--gf-slot': slot,
            '--gf-depth': visible.length - 1 - v,
            '--gf-jx': `${((jitter() - 0.5) * 10).toFixed(2)}px`,
            '--gf-jr': `${((jitter() - 0.5) * 3.2).toFixed(2)}deg`,
            zIndex: v + 1,
          } as React.CSSProperties,
          onAnimationEnd: id === droppedId ? onDropSettled : undefined,
        };

        return (
          <div key={id} role="listitem" className="gf-sheet-slot">
            {file.href ? (
              isInternalHref(file.href) ? (
                <Link
                  {...sheetProps}
                  href={file.href}
                  prefetch={false}
                  onClick={() => onFileSelect?.(file, startIndex + v)}
                >
                  {inner}
                </Link>
              ) : (
                <a
                  {...sheetProps}
                  href={file.href}
                  onClick={() => onFileSelect?.(file, startIndex + v)}
                >
                  {inner}
                </a>
              )
            ) : (
              <button
                {...sheetProps}
                type="button"
                onClick={() => onFileSelect?.(file, startIndex + v)}
              >
                {inner}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
