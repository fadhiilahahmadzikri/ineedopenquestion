'use client';

import * as React from 'react';
import Link from 'next/link';
import { cn } from '@/shared/lib/utils';
import { isInternalHref } from './folder-geometry';
import type { FolderMenuItem, GlassFolderAction, GlassFolderLabels } from './types';

interface FolderCornerActionProps {
  action: GlassFolderAction;
  actionHref?: string;
  actionLabel?: string;
  label: string;
  labels: GlassFolderLabels;
  bump: number;
  open: boolean;
  onToggleOpen: () => void;
  menu: FolderMenuItem[];
  menuId: string;
  menuOpen: boolean;
  setMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  keyRef: React.RefObject<HTMLButtonElement | null>;
  menuRef: React.RefObject<HTMLDivElement | null>;
  onAddFile: () => void;
}

export function FolderCornerAction({
  action,
  actionHref,
  actionLabel,
  label,
  labels,
  bump,
  open,
  onToggleOpen,
  menu,
  menuId,
  menuOpen,
  setMenuOpen,
  keyRef,
  menuRef,
  onAddFile,
}: FolderCornerActionProps) {
  if (action === 'none') return null;

  if (action === 'link' && actionHref) {
    const resolvedLabel = actionLabel ?? `${labels.linkActionLabelPrefix} ${label}`;
    const arrowGlyph = (
      <svg className="gf-glyph gf-glyph--arrow" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M7 17 17 7M10 7h7v7" />
      </svg>
    );
    return isInternalHref(actionHref) ? (
      <Link
        href={actionHref}
        prefetch={false}
        className="gf-key gf-key--more"
        aria-label={resolvedLabel}
      >
        {arrowGlyph}
      </Link>
    ) : (
      <a href={actionHref} className="gf-key gf-key--more" aria-label={resolvedLabel}>
        {arrowGlyph}
      </a>
    );
  }

  if (action !== 'add' && action !== 'more') return null;

  const menuItems: FolderMenuItem[] = [
    {
      label: open ? labels.closeMenuLabel : labels.openMenuLabel,
      onSelect: onToggleOpen,
    },
    ...menu,
  ];

  const onMenuKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
    if (items.length === 0) return;
    const at = items.indexOf(document.activeElement as HTMLElement);
    const go = (idx: number) => {
      e.preventDefault();
      items[(idx + items.length) % items.length]?.focus();
    };
    if (e.key === 'ArrowDown') go(at + 1);
    else if (e.key === 'ArrowUp') go(at - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(items.length - 1);
    else if (e.key === 'Tab') setMenuOpen(false);
  };

  return (
    <>
      <button
        ref={keyRef}
        type="button"
        className={`gf-key gf-key--${action}`}
        aria-label={
          actionLabel ??
          (action === 'add'
            ? `${labels.addLabelPrefix} ${label}`
            : `${labels.moreLabelPrefix} ${label}`)
        }
        aria-haspopup={action === 'more' ? 'menu' : undefined}
        aria-expanded={action === 'more' ? menuOpen : undefined}
        aria-controls={action === 'more' ? menuId : undefined}
        onClick={() => (action === 'add' ? onAddFile() : setMenuOpen((prev) => !prev))}
      >
        {action === 'add' ? (
          <svg
            key={bump}
            className="gf-glyph gf-glyph--plus"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path d="M12 4.5v15M4.5 12h15" />
          </svg>
        ) : (
          <svg className="gf-glyph gf-glyph--more" viewBox="0 0 30 12" aria-hidden="true">
            <rect x="1" y="1.5" width="8" height="9" rx="3.4" />
            <rect x="11" y="1.5" width="8" height="9" rx="3.4" />
            <rect x="21" y="1.5" width="8" height="9" rx="3.4" />
          </svg>
        )}
      </button>

      {action === 'more' ? (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={`${label} ${labels.menuSuffix}`}
          className="gf-menu"
          data-open={menuOpen ? 'true' : undefined}
          onKeyDown={onMenuKey}
        >
          {menuItems.map((item, idx) =>
            item.href ? (
              <Link
                key={`${item.label}-${idx}`}
                href={item.href}
                prefetch={false}
                role="menuitem"
                tabIndex={-1}
                aria-disabled={!menuOpen || undefined}
                className={cn('gf-menu-item', item.danger && 'gf-menu-item--danger')}
                onClick={() => {
                  setMenuOpen(false);
                  item.onSelect?.();
                }}
              >
                {item.label}
              </Link>
            ) : (
              <button
                key={`${item.label}-${idx}`}
                type="button"
                role="menuitem"
                tabIndex={-1}
                disabled={!menuOpen}
                className={cn('gf-menu-item', item.danger && 'gf-menu-item--danger')}
                onClick={() => {
                  setMenuOpen(false);
                  keyRef.current?.focus();
                  item.onSelect?.();
                }}
              >
                {item.label}
              </button>
            ),
          )}
        </div>
      ) : null}
    </>
  );
}
