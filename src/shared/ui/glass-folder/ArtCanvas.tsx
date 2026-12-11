'use client';

import * as React from 'react';
import { paintArt } from './art-generator';
import { resolveArtRecipe } from './art-presets';
import type { ArtPreset, ArtRecipe } from './types';

interface ArtCanvasProps {
  art: ArtPreset | ArtRecipe;
  seed: number;
  w: number;
  h: number;
  density: number;
  priority: number;
  className?: string;
}

/**
 * Renders procedural OKLCH/LCH mesh art onto a canvas via the shared frame-budgeted
 * queue, signaling readiness with `data-ready` without triggering extra React renders.
 */
export function ArtCanvas({ art, seed, w, h, density, priority, className }: ArtCanvasProps) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const recipeJson = JSON.stringify(resolveArtRecipe(art));
  const pixelW = Math.round(w * density);
  const pixelH = Math.round(h * density);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let live = true;
    delete canvas.dataset.ready;

    const recipe = JSON.parse(recipeJson) as ArtRecipe;
    void paintArt(recipe, seed, pixelW, pixelH, priority).then((src) => {
      const target = canvasRef.current;
      if (!live || !target) return;
      target.width = src.width;
      target.height = src.height;
      target.getContext('2d')?.drawImage(src, 0, 0);
      target.dataset.ready = 'true';
    });

    return () => {
      live = false;
    };
  }, [recipeJson, seed, pixelW, pixelH, priority]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={className}
      style={{ width: w, height: h, maxWidth: 'none' }}
    />
  );
}
