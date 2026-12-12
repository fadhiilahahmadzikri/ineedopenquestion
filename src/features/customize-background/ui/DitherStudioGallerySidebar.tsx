'use client';

import { SearchIcon, XIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { cn } from '@/shared/lib/utils';
import { BentoWorkspaceSidebar } from '@/shared/ui/bento-workspace-shell';
import { Button } from '@/shared/ui/button';
import { HorizontalScrollStrip } from '@/shared/ui/horizontal-scroll-strip';
import { Input } from '@/shared/ui/input';
import {
  DITHER_TEXTURE_CATEGORIES,
  DITHER_TEXTURE_STRATEGIES,
} from '../model/strategies';
import type {
  DashboardDitherConfig,
  DitherThemeMode,
  DitherTextureCategory,
} from '../model/types';
import { TextureThumbnail } from './TextureThumbnail';

interface DitherStudioGallerySidebarProps {
  open: boolean;
  config: DashboardDitherConfig;
  mode: DitherThemeMode;
  onSelectTexture: (textureId: string) => void;
}

type CategoryFilter = 'all' | DitherTextureCategory;

export function DitherStudioGallerySidebar({
  open,
  config,
  mode,
  onSelectTexture,
}: DitherStudioGallerySidebarProps) {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('all');

  const filteredTextures = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return DITHER_TEXTURE_STRATEGIES.filter((strategy) => {
      if (selectedCategory !== 'all' && strategy.category !== selectedCategory) {
        return false;
      }
      if (!normalizedQuery) return true;
      return (
        strategy.name.toLowerCase().includes(normalizedQuery) ||
        strategy.description.toLowerCase().includes(normalizedQuery) ||
        strategy.category.toLowerCase().includes(normalizedQuery) ||
        strategy.id.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [query, selectedCategory]);

  return (
    <BentoWorkspaceSidebar
      open={open}
      side="left"
      widthClassName="w-[300px] sm:w-[320px] lg:w-[344px]"
      className="z-20 max-sm:absolute max-sm:inset-y-0 max-sm:left-0 max-sm:shadow-xl"
    >
      <div className="flex h-full min-h-0 flex-col bg-card">
        <div className="space-y-2.5 border-b border-border/70 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold tracking-wide text-foreground uppercase">
              Galeri Tekstur
            </span>
            <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
              {filteredTextures.length} / {DITHER_TEXTURE_STRATEGIES.length} pola
            </span>
          </div>

          <div className="relative">
            <SearchIcon
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari 50 pola tekstur..."
              aria-label="Cari pola tekstur dithering"
              className="h-8 pr-7 pl-8 text-xs"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Bersihkan pencarian"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
              >
                <XIcon className="size-3.5" />
              </button>
            )}
          </div>

          <HorizontalScrollStrip
            activeKey={selectedCategory}
            fadeSurface="card"
            showLeftCue
            stripClassName="gap-1.5"
          >
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={cn(
                'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors',
                selectedCategory === 'all'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              Semua
            </button>
            {DITHER_TEXTURE_CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={cn(
                  'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors',
                  selectedCategory === category
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                {category}
              </button>
            ))}
          </HorizontalScrollStrip>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2.5">
          {filteredTextures.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border/70 px-4 py-8 text-center">
              <p className="text-xs font-medium text-muted-foreground">
                Tidak ada pola yang cocok dengan pencarian Anda.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setQuery('');
                  setSelectedCategory('all');
                }}
              >
                Reset Filter
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {filteredTextures.map((strategy) => {
                const selected = strategy.id === config.textureId;
                return (
                  <button
                    key={strategy.id}
                    type="button"
                    data-texture-id={strategy.id}
                    aria-pressed={selected}
                    onClick={() => onSelectTexture(strategy.id)}
                    title={strategy.description}
                    className={cn(
                      'group flex flex-col overflow-hidden rounded-xl border text-left transition-all',
                      selected
                        ? 'border-primary bg-primary/8 ring-2 ring-primary/25'
                        : 'border-border/65 bg-card/80 hover:border-border hover:bg-muted/35',
                    )}
                  >
                    <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-border/50 bg-background">
                      <TextureThumbnail
                        textureId={strategy.id}
                        config={config}
                        mode={mode}
                      />
                    </div>
                    <div className="space-y-0.5 p-2">
                      <p className="truncate text-[11px] font-semibold text-foreground">
                        {strategy.name}
                      </p>
                      <p className="truncate text-[10px] text-muted-foreground">
                        {strategy.shape}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </BentoWorkspaceSidebar>
  );
}
