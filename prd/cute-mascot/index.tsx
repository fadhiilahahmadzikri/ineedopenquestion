import React, { useEffect, useRef, useState, useCallback, Component } from 'react';

/**
 * ============================================================================
 * DESIGN TOKENS, CONSTANTS & CUSTOMIZABLE MESSAGES
 * ============================================================================
 */
const GRID_SIZE = 112; // Resolusi kanvas pixel sprite hantu (112x112)
const BUBBLE_W = 112; // Resolusi pixel speech bubble (rasio pixel identik dengan hantu)
const BUBBLE_H = 50;
const TRAIL_COUNT = 4; // Jumlah lapisan afterimage motion blur

const BG_RGB = [22, 26, 46]; // Warna latar retro twilight untuk blending depth fog

const BAYER_2X2 = [
  [0.0, 0.5],
  [0.75, 0.25],
];

const GHOST_COLOR_PRESETS = [
  { id: 'classic-white', label: 'Classic White', hex: '#F6F9FF' },
  { id: 'mist-blue', label: 'Mist Blue', hex: '#CDE7FF' },
  { id: 'soft-lavender', label: 'Soft Lavender', hex: '#E5D4FF' },
  { id: 'peach-blush', label: 'Peach Blush', hex: '#FFD6E0' },
  { id: 'seafoam-mint', label: 'Seafoam Mint', hex: '#C8F5E4' },
  { id: 'buttercream', label: 'Buttercream', hex: '#FFF0BD' },
];

// Pesan idle retro (mudah diubah sesuka hati, hanya muncul saat Decoy: OFF)
const DEFAULT_IDLE_MESSAGES = [
  'psst... lagi ngapain?',
  'boo! kaget gak? hehe',
  'melayang santai dulu~',
  'kok diem aja sih?',
  'zzz... eh masih melek!',
  'halo manusia di sana!',
  'aku liat kamu lho...',
];

// Pesan khusus saat hantu menyerobot maju (spoof lunge)
const DEFAULT_SPOOF_MESSAGES = [
  'HIIIHUUU...!',
  'SANTAI AJA BANG!',
  'AKU TAU KAMU LAGI LIAT AKU!',
  'WOOO!! HALOOO!!',
];

/**
 * ============================================================================
 * MATH & PIXEL PALETTE UTILITIES
 * ============================================================================
 */
function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function hexToRgb(hex) {
  const clean = String(hex || '#F6F9FF').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, 'F').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [246, 249, 255];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/**
 * Membangun 5-tone hue-shifted retro palette + warna rongga bawah dari warna dasar.
 * Tanpa outline hitam: siluet dan lipatan terbentuk murni lewat shading & dithering.
 */
function buildRetroGhostPalette(baseRgb, fogFactor = 0) {
  const [r, g, b] = baseRgb;
  const mixFog = (c) => [
    Math.round(lerp(c[0], BG_RGB[0], fogFactor)),
    Math.round(lerp(c[1], BG_RGB[1], fogFactor)),
    Math.round(lerp(c[2], BG_RGB[2], fogFactor)),
  ];

  const highlight = mixFog([
    clamp(Math.round(r * 1.06 + 16), 0, 255),
    clamp(Math.round(g * 1.05 + 14), 0, 255),
    clamp(Math.round(b * 1.03 + 10), 0, 255),
  ]);

  const lit = mixFog([
    clamp(Math.round(r), 0, 255),
    clamp(Math.round(g), 0, 255),
    clamp(Math.round(b), 0, 255),
  ]);

  // Hue-shift sedikit dingin (kebiruan/ungu lembut) di area bayangan agar lembut & retro
  const mid = mixFog([
    clamp(Math.round(r * 0.85 - 4), 0, 255),
    clamp(Math.round(g * 0.87 - 2), 0, 255),
    clamp(Math.round(b * 0.94 + 6), 0, 255),
  ]);

  const shadow = mixFog([
    clamp(Math.round(r * 0.67 - 10), 0, 255),
    clamp(Math.round(g * 0.71 - 6), 0, 255),
    clamp(Math.round(b * 0.84 + 10), 0, 255),
  ]);

  const deepFold = mixFog([
    clamp(Math.round(r * 0.51 - 12), 0, 255),
    clamp(Math.round(g * 0.56 - 8), 0, 255),
    clamp(Math.round(b * 0.72 + 12), 0, 255),
  ]);

  const cavity = mixFog([
    clamp(Math.round(r * 0.34 - 10), 0, 255),
    clamp(Math.round(g * 0.39 - 6), 0, 255),
    clamp(Math.round(b * 0.55 + 14), 0, 255),
  ]);

  const eyeDark = mixFog([18, 22, 40]);
  const eyeGlint = mixFog([215, 228, 255]);

  return {
    ramp: [deepFold, shadow, mid, lit, highlight],
    cavity,
    eyeDark,
    eyeGlint,
  };
}

/**
 * ============================================================================
 * RETRO CHIPTUNE SOUND ENGINE (Web Audio API - Self-Contained)
 * ============================================================================
 */
function createRetroSoundEngine() {
  let audioCtx = null;

  const ensureContext = () => {
    try {
      if (typeof window === 'undefined') return null;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!audioCtx) {
        audioCtx = new AudioCtx();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    } catch {
      return null;
    }
  };

  const playTone = (enabled, { type = 'square', startFreq, endFreq, duration, volume = 0.05 }) => {
    if (!enabled) return;
    const ctx = ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(startFreq, now);
      if (endFreq && endFreq !== startFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Abaikan jika browser belum mengizinkan autoplay audio
    }
  };

  return {
    unlock() {
      ensureContext();
    },
    playTypeBlip(enabled, charIndex = 0) {
      const notes = [520, 580, 640, 560, 620];
      const f = notes[charIndex % notes.length];
      playTone(enabled, {
        type: 'square',
        startFreq: f,
        endFreq: f * 0.92,
        duration: 0.045,
        volume: 0.022,
      });
    },
    playBubblePop(enabled) {
      playTone(enabled, {
        type: 'triangle',
        startFreq: 340,
        endFreq: 690,
        duration: 0.095,
        volume: 0.045,
      });
    },
    playBounce(enabled) {
      playTone(enabled, {
        type: 'sine',
        startFreq: 310,
        endFreq: 540,
        duration: 0.13,
        volume: 0.04,
      });
    },
    playZip(enabled) {
      playTone(enabled, {
        type: 'sawtooth',
        startFreq: 260,
        endFreq: 860,
        duration: 0.12,
        volume: 0.032,
      });
    },
    playSpoofLunge(enabled) {
      if (!enabled) return;
      playTone(true, {
        type: 'triangle',
        startFreq: 210,
        endFreq: 760,
        duration: 0.17,
        volume: 0.06,
      });
      window.setTimeout(() => {
        playTone(true, {
          type: 'square',
          startFreq: 760,
          endFreq: 490,
          duration: 0.15,
          volume: 0.045,
        });
      }, 135);
    },
  };
}

/**
 * ============================================================================
 * PIXEL SPEECH BUBBLE GEOMETRY MASK (Rounded Pixel Box + Crisp Tail Left/Right)
 * ============================================================================
 */
function buildBubbleVariantMask(tailSide) {
  const fill = new Uint8Array(BUBBLE_W * BUBBLE_H);
  const border = new Uint8Array(BUBBLE_W * BUBBLE_H);

  const x0 = 4;
  const x1 = 107;
  const y0 = 3;
  const y1 = 37;

  // 1. Isi badan kotak sudut membulat pixel (bevel 3 langkah)
  for (let y = y0; y <= y1; y++) {
    let inset = 0;
    if (y === y0 || y === y1) inset = 3;
    else if (y === y0 + 1 || y === y1 - 1) inset = 2;
    else if (y === y0 + 2 || y === y1 - 2) inset = 1;

    for (let x = x0 + inset; x <= x1 - inset; x++) {
      fill[y * BUBBLE_W + x] = 1;
    }
  }

  // 2. Ekor segitiga rapi agak ke kiri (atau dicerminkan ke kanan)
  const leftTailRows = [
    [38, 21, 31],
    [39, 21, 30],
    [40, 20, 28],
    [41, 20, 27],
    [42, 19, 25],
    [43, 19, 24],
    [44, 18, 22],
    [45, 18, 20],
    [46, 18, 18],
  ];

  for (let i = 0; i < leftTailRows.length; i++) {
    const [ty, rawStart, rawEnd] = leftTailRows[i];
    const txStart = tailSide === 'right' ? BUBBLE_W - 1 - rawEnd : rawStart;
    const txEnd = tailSide === 'right' ? BUBBLE_W - 1 - rawStart : rawEnd;
    for (let x = txStart; x <= txEnd; x++) {
      fill[ty * BUBBLE_W + x] = 1;
    }
  }

  // 3. Outline 1px tegas otomatis mengelilingi badan & ekor (4-neighbor dilation)
  for (let y = 1; y < BUBBLE_H - 1; y++) {
    for (let x = 1; x < BUBBLE_W - 1; x++) {
      const idx = y * BUBBLE_W + x;
      if (fill[idx]) continue;
      if (
        fill[idx - 1] ||
        fill[idx + 1] ||
        fill[idx - BUBBLE_W] ||
        fill[idx + BUBBLE_W]
      ) {
        border[idx] = 1;
      }
    }
  }

  return { fill, border };
}

const RETRO_BUBBLE_MASKS = {
  left: buildBubbleVariantMask('left'),
  right: buildBubbleVariantMask('right'),
  x0: 4,
  x1: 107,
  y0: 3,
  y1: 37,
  tipLeftRatioX: 18.5 / BUBBLE_W,
  tipRightRatioX: (BUBBLE_W - 1 - 18.5) / BUBBLE_W,
};

/**
 * ============================================================================
 * ATOMS
 * ============================================================================
 */

/**
 * Atom: ColorSwatchAtom
 * Tombol swatch pixel-style untuk preset warna dan pemilih warna kustom.
 */
function ColorSwatchAtom({ hex, label, isSelected, isCustom = false, onSelect }) {
  if (isCustom) {
    return (
      <label
        title={label}
        aria-label={label}
        className={`relative flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-sm cursor-pointer transition-transform duration-150 select-none ${
          isSelected
            ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#1a1f38]'
            : 'hover:scale-105 ring-1 ring-white/30'
        }`}
        style={{
          background:
            'conic-gradient(from 0deg, #fda4af, #fcd34d, #86efac, #93c5fd, #c4b5fd, #fda4af)',
        }}
      >
        <span
          className="w-3.5 h-3.5 rounded-[2px] border border-[#121629] shadow-inner"
          style={{ backgroundColor: hex }}
        />
        <input
          type="color"
          value={hex}
          onChange={(e) => onSelect(e.target.value)}
          className="sr-only"
          aria-label="Pick custom ghost color"
        />
      </label>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onSelect(hex)}
      title={label}
      aria-label={label}
      aria-pressed={isSelected}
      className={`w-8 h-8 sm:w-9 sm:h-9 rounded-sm cursor-pointer transition-transform duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
        isSelected
          ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#1a1f38]'
          : 'hover:scale-105 ring-1 ring-white/30'
      }`}
      style={{ backgroundColor: hex }}
    />
  );
}

/**
 * Atom: RetroToggleAtom
 * Tombol toggle minimalis bergaya retro (untuk Decoy ON/OFF & SFX ON/OFF).
 */
function RetroToggleAtom({ label, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`px-2.5 py-1.5 rounded-sm font-mono text-[11px] sm:text-xs font-bold tracking-wider uppercase cursor-pointer transition-colors duration-150 select-none border ${
        active
          ? 'bg-[#c4ceff] text-[#14182e] border-white shadow-[0_2px_0_#5c63b8]'
          : 'bg-[#1f2645] text-[#9aa5ce] border-white/20 hover:border-white/40 hover:text-white'
      }`}
    >
      {label}: {active ? 'ON' : 'OFF'}
    </button>
  );
}

/**
 * Atom: RetroCloudBubbleAtom
 * Speech bubble retro pixel-art (kotak membulat + ekor segitiga kiri/kanan +
 * gradasi pixel-dither bergerak di tepi bawah + kinetic typewriter).
 */
function RetroCloudBubbleAtom({ bubble, bubbleWrapRef, soundEngine, soundEnabled }) {
  const [visibleCount, setVisibleCount] = useState(0);
  const bubbleCanvasRef = useRef(null);
  const soundEnabledRef = useRef(soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  // Kinetic typewriter per huruf
  useEffect(() => {
    if (!bubble) {
      setVisibleCount(0);
      return;
    }

    setVisibleCount(0);
    soundEngine.playBubblePop(soundEnabledRef.current);

    let index = 0;
    let timerId = null;

    const tick = () => {
      index += 1;
      setVisibleCount(index);
      const ch = bubble.text[index - 1];
      if (ch && ch !== ' ') {
        soundEngine.playTypeBlip(soundEnabledRef.current, index);
      }
      if (index < bubble.text.length) {
        const delay = ch === '.' || ch === '!' || ch === '?' ? 115 : 40 + (index % 3) * 10;
        timerId = window.setTimeout(tick, delay);
      }
    };

    timerId = window.setTimeout(tick, 95);
    return () => {
      if (timerId) window.clearTimeout(timerId);
    };
  }, [bubble, soundEngine]);

  // Animasi pixel-dither bergerak pada shading bawah bubble (tanpa asap & tanpa shaky)
  useEffect(() => {
    if (!bubble) return;
    const canvas = bubbleCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const tailSide = bubble.tailSide === 'right' ? 'right' : 'left';
    const { fill, border } = RETRO_BUBBLE_MASKS[tailSide];
    const { x0, x1 } = RETRO_BUBBLE_MASKS;
    const imageData = ctx.createImageData(BUBBLE_W, BUBBLE_H);
    const data = imageData.data;
    const isSpoof = bubble.variant === 'spoof';

    const BORDER_RGB = [12, 15, 28];
    const SHADOW_RGB = [9, 12, 24];
    const TONE_RAMP = [
      [255, 255, 255],
      [226, 231, 255],
      [194, 203, 252],
      [166, 177, 242],
    ];

    let rafId = null;
    const startMs = performance.now();

    const drawBubbleFrame = (now) => {
      rafId = requestAnimationFrame(drawBubbleFrame);
      const t = (now - startMs) / 1000;
      const speed = isSpoof ? 4.8 : 2.9;

      data.fill(0);

      for (let y = 0; y < BUBBLE_H; y++) {
        const bayerRow = BAYER_2X2[y & 1];
        for (let x = 0; x < BUBBLE_W; x++) {
          const idx = y * BUBBLE_W + x;
          const pIdx = idx * 4;
          const bayer = bayerRow[x & 1];

          if (border[idx]) {
            data[pIdx] = BORDER_RGB[0];
            data[pIdx + 1] = BORDER_RGB[1];
            data[pIdx + 2] = BORDER_RGB[2];
            data[pIdx + 3] = 255;
            continue;
          }

          if (fill[idx]) {
            const edgeDist = Math.min(x - x0, x1 - x);
            const cornerLift = Math.max(0, 6 - edgeDist) * 0.78;
            const ditherWave =
              Math.sin(x * 0.16 - t * speed) * 1.65 +
              Math.cos(x * 0.09 + t * (speed * 0.62)) * 0.9;

            const shadeStart = 28.8 - cornerLift + ditherWave;
            const rawShade = (y - shadeStart) / 10.2;
            const shade = clamp(rawShade, 0, 0.999);

            const scaled = shade * (TONE_RAMP.length - 1);
            const baseBand = Math.floor(scaled);
            const frac = scaled - baseBand;
            const band =
              frac > 0.18 + bayer * 0.64
                ? Math.min(TONE_RAMP.length - 1, baseBand + 1)
                : baseBand;

            const c = TONE_RAMP[band];
            data[pIdx] = c[0];
            data[pIdx + 1] = c[1];
            data[pIdx + 2] = c[2];
            data[pIdx + 3] = 255;
            continue;
          }

          // Drop shadow pixel-dither tipis tepat di bawah garis luar bubble
          if (x >= 2 && y >= 2) {
            const srcIdx = (y - 2) * BUBBLE_W + (x - 2);
            if ((fill[srcIdx] || border[srcIdx]) && bayer > 0.45) {
              data[pIdx] = SHADOW_RGB[0];
              data[pIdx + 1] = SHADOW_RGB[1];
              data[pIdx + 2] = SHADOW_RGB[2];
              data[pIdx + 3] = 115;
            }
          }
        }
      }

      ctx.putImageData(imageData, 0, 0);
    };

    rafId = requestAnimationFrame(drawBubbleFrame);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [bubble]);

  if (!bubble) {
    return (
      <div
        ref={bubbleWrapRef}
        className="pointer-events-none fixed top-0 left-0 z-30 opacity-0"
      />
    );
  }

  const isSpoof = bubble.variant === 'spoof';
  const tailSide = bubble.tailSide === 'right' ? 'right' : 'left';
  const tipOriginX =
    tailSide === 'right'
      ? RETRO_BUBBLE_MASKS.tipRightRatioX * 100
      : RETRO_BUBBLE_MASKS.tipLeftRatioX * 100;
  const typedText = bubble.text.slice(0, visibleCount);
  const isTyping = visibleCount < bubble.text.length;

  return (
    <div
      ref={bubbleWrapRef}
      className="pointer-events-none fixed top-0 left-0 z-30 will-change-transform select-none"
      style={{
        transform: 'translate3d(-999px, -999px, 0)',
        transformOrigin: `${tipOriginX.toFixed(1)}% 100%`,
      }}
    >
      <div
        className="retro-bubble-pop"
        style={{ transformOrigin: `${tipOriginX.toFixed(1)}% 100%` }}
      >
        <div className="retro-bubble-float relative w-[204px] h-[91px] sm:w-[224px] sm:h-[100px] flex items-center justify-center">
          <canvas
            ref={bubbleCanvasRef}
            width={BUBBLE_W}
            height={BUBBLE_H}
            aria-hidden="true"
            className="absolute inset-0 w-full h-full"
            style={{ imageRendering: 'pixelated' }}
          />

          <p
            className={`relative z-10 px-5 pt-1 pb-4 font-mono text-center leading-tight tracking-tight ${
              isSpoof
                ? 'text-[12px] sm:text-[13px] font-black text-[#121629]'
                : 'text-[11px] sm:text-[12px] font-bold text-[#1a2038]'
            }`}
          >
            {typedText.split('').map((char, idx) => (
              <span
                key={`${bubble.id}-${idx}`}
                className="inline-block retro-kinetic-char"
                style={{
                  animationDelay: `${Math.min(idx * 12, 120)}ms`,
                }}
              >
                {char === ' ' ? '\u00A0' : char}
              </span>
            ))}
            {isTyping && (
              <span
                className="inline-block w-[6px] h-[11px] ml-0.5 align-middle bg-[#1a2038] animate-pulse"
                aria-hidden="true"
              />
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * Atom: RetroPixelCanvasAtom
 * Merender kanvas FX asap anime cel-shaded, 4 layer afterimage motion blur,
 * garis speedline, dan sprite hantu pixel utama.
 */
function RetroPixelCanvasAtom({
  wrapperRef,
  canvasRef,
  fxCanvasRef,
  trailWrapRefs,
  trailCanvasRefs,
  streakRef,
}) {
  const spriteBoxClass =
    'pointer-events-none fixed top-0 left-0 w-[196px] h-[196px] sm:w-[224px] sm:h-[224px] -ml-[98px] -mt-[98px] sm:-ml-[112px] sm:-mt-[112px] will-change-transform select-none';

  return (
    <>
      {/* Kanvas FX Asap Retro Anime Cel-Shaded (putih + lavender + outline periwinkle) */}
      <canvas
        ref={fxCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10 w-full h-full"
        style={{ imageRendering: 'pixelated' }}
      />

      {/* Layer Motion-Blur Afterimages */}
      {Array.from({ length: TRAIL_COUNT }).map((_, i) => (
        <div
          key={`trail-${i}`}
          ref={(el) => {
            trailWrapRefs.current[i] = el;
          }}
          className={`${spriteBoxClass} z-10 opacity-0`}
          aria-hidden="true"
        >
          <canvas
            ref={(el) => {
              trailCanvasRefs.current[i] = el;
            }}
            width={GRID_SIZE}
            height={GRID_SIZE}
            className="w-full h-full"
            style={{ imageRendering: 'pixelated' }}
          />
        </div>
      ))}

      {/* Speedline Streak Ringan Saat Snap-Dash */}
      <div
        ref={streakRef}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-10 h-[3px] w-[86px] -mt-[1.5px] opacity-0 will-change-transform"
        style={{
          background:
            'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(210,220,255,0.75) 55%, rgba(255,255,255,0.95) 100%)',
          transformOrigin: '100% 50%',
        }}
      />

      {/* Sprite Hantu Pixel Utama */}
      <div
        ref={wrapperRef}
        role="img"
        aria-label="Cute retro floating pixel ghost"
        className={`${spriteBoxClass} z-20`}
      >
        <canvas
          ref={canvasRef}
          width={GRID_SIZE}
          height={GRID_SIZE}
          className="w-full h-full"
          style={{ imageRendering: 'pixelated' }}
        />
      </div>
    </>
  );
}

/**
 * ============================================================================
 * MOLECULES
 * ============================================================================
 */

/**
 * Molecule: GhostColorControl
 * Satu kontrol bar retro minimal: pemilih warna hantu + konfigurasi Decoy & SFX.
 */
function GhostColorControl({
  color,
  onChange,
  decoyEnabled,
  onToggleDecoy,
  soundEnabled,
  onToggleSound,
}) {
  const isPreset = GHOST_COLOR_PRESETS.some(
    (preset) => preset.hex.toLowerCase() === color.toLowerCase()
  );

  return (
    <div
      data-ghost-ui="true"
      role="group"
      aria-label="Retro ghost color and mode controls"
      className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 px-3.5 py-2.5 rounded-md bg-[#181d36]/85 backdrop-blur-md border-2 border-white/20 shadow-[0_10px_30px_rgba(0,0,0,0.45)]"
    >
      <div className="flex items-center gap-2">
        {GHOST_COLOR_PRESETS.map((preset) => (
          <ColorSwatchAtom
            key={preset.id}
            hex={preset.hex}
            label={preset.label}
            isSelected={preset.hex.toLowerCase() === color.toLowerCase()}
            onSelect={onChange}
          />
        ))}

        <span className="w-px h-5 bg-white/20 mx-0.5" aria-hidden="true" />

        <ColorSwatchAtom
          hex={color}
          label="Custom color"
          isCustom
          isSelected={!isPreset}
          onSelect={onChange}
        />
      </div>

      <span className="hidden sm:inline-block w-px h-5 bg-white/20 mx-1" aria-hidden="true" />

      <div className="flex items-center gap-2">
        <RetroToggleAtom label="Decoy" active={decoyEnabled} onClick={onToggleDecoy} />
        <RetroToggleAtom label="SFX" active={soundEnabled} onClick={onToggleSound} />
      </div>
    </div>
  );
}

/**
 * ============================================================================
 * ORGANISMS
 * ============================================================================
 */

/**
 * Organism: RetroGhostOrganism
 * Menyatukan seluruh logika animasi hantu pixel 2.5D:
 * - Decoy ON: melayang mengikuti kursor dengan fisika pegas, refleks cepat, & mata melirik kursor
 * - Decoy OFF: bebas menjelajah sumbu X, Y, Z dengan refleks snap-dash + motion blur +
 *   spoof lunge maju ke layar + speech bubble pixel-dithered berperspektif 2.5D
 * - Efek asap cel-shaded retro anime saat dash, rem, & spoof
 */
function RetroGhostOrganism({
  color,
  decoyEnabled,
  soundEnabled,
  idleMessages = DEFAULT_IDLE_MESSAGES,
  spoofMessages = DEFAULT_SPOOF_MESSAGES,
}) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const fxCanvasRef = useRef(null);
  const trailWrapRefs = useRef([]);
  const trailCanvasRefs = useRef([]);
  const streakRef = useRef(null);
  const bubbleWrapRef = useRef(null);

  const targetRgbRef = useRef(hexToRgb(color));
  const decoyEnabledRef = useRef(decoyEnabled);
  const soundEnabledRef = useRef(soundEnabled);
  const idleMessagesRef = useRef(idleMessages);
  const spoofMessagesRef = useRef(spoofMessages);
  const soundEngineRef = useRef(createRetroSoundEngine());

  const [activeBubble, setActiveBubble] = useState(null);
  const activeBubbleMetaRef = useRef(null);

  useEffect(() => {
    targetRgbRef.current = hexToRgb(color);
  }, [color]);

  useEffect(() => {
    decoyEnabledRef.current = decoyEnabled;
    // Saat decoy aktif, sembunyikan speech bubble secara langsung
    if (decoyEnabled) {
      activeBubbleMetaRef.current = null;
      setActiveBubble(null);
    }
  }, [decoyEnabled]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    idleMessagesRef.current = idleMessages;
    spoofMessagesRef.current = spoofMessages;
  }, [idleMessages, spoofMessages]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    const fxCanvas = fxCanvasRef.current;
    if (!canvas || !wrapper) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;
    const fxCtx = fxCanvas ? fxCanvas.getContext('2d', { alpha: true }) : null;

    // Kanvas FX resolusi pixel 2x agar cel-shaded smoke menyatu dengan gaya retro
    const FX_PIXEL_RATIO = 2;
    const resizeFxCanvas = () => {
      if (!fxCanvas || typeof window === 'undefined') return;
      fxCanvas.width = Math.max(1, Math.ceil(window.innerWidth / FX_PIXEL_RATIO));
      fxCanvas.height = Math.max(1, Math.ceil(window.innerHeight / FX_PIXEL_RATIO));
    };
    resizeFxCanvas();

    const soundEngine = soundEngineRef.current;
    const imageData = ctx.createImageData(GRID_SIZE, GRID_SIZE);
    const data = imageData.data;
    const currentRgb = [...targetRgbRef.current];

    const initW = typeof window !== 'undefined' ? window.innerWidth : 900;
    const initH = typeof window !== 'undefined' ? window.innerHeight : 640;

    const gazeSequence = [
      { yaw: 0.0, pitch: 0.0, hold: 1.7 },
      { yaw: -0.85, pitch: -0.05, hold: 1.9 },
      { yaw: 0.0, pitch: 0.05, hold: 1.3 },
      { yaw: 0.92, pitch: 0.08, hold: 2.1 }, // Melirik ke kanan -> memicu bounce ceria!
      { yaw: 0.0, pitch: 0.0, hold: 1.4 },
      { yaw: -0.7, pitch: 0.1, hold: 1.8 },
      { yaw: 0.85, pitch: -0.04, hold: 2.0 },
    ];

    const state = {
      posX: initW * 0.5,
      posY: initH * 0.44,
      posZ: 0.0, // -0.9 (jauh ke belakang) .. 0 (normal) .. +1.05 (maju dekat wajah)

      velX: 0,
      velY: 0,
      velZ: 0,

      // Posisi pointer untuk Decoy mode
      pointerX: initW * 0.5,
      pointerY: initH * 0.44,
      pointerActive: false,
      lastPointerMoveTime: 0,
      lastPointerZipSfx: -10,

      // State jelajah 2.5D otonom (Decoy OFF)
      roamMode: 'idle', // 'idle' | 'glide' | 'dash-prep' | 'snap-dash' | 'spoof-prep' | 'spoof-lunge' | 'spoof-hold' | 'spoof-retreat'
      roamTimer: 1.5,
      targetX: initW * 0.5,
      targetY: initH * 0.44,
      targetZ: 0.0,
      dashFromX: initW * 0.5,
      dashFromY: initH * 0.44,
      dashFromZ: 0.0,
      dashElapsed: 0,
      dashDuration: 0.15,

      // State bubble idle/spoof
      bubbleTimer: 0,
      lastMsgIdx: -1,

      // Mata & ekspresi
      gazeIndex: 0,
      gazeTimer: 1.2,
      targetGazeYaw: 0,
      targetGazePitch: 0,
      currentGazeYaw: 0,
      currentGazePitch: 0,

      // Bounce ceria saat melirik kanan atau diklik
      rightBounceProgress: 1.0,

      // Kedipan natural + double blink
      blinkCooldown: 2.2,
      blinkPhase: -1,
      pendingDoubleBlink: false,

      // Inersia halus untuk gerakan kain ubur-ubur
      smoothVelX: 0,
      smoothVelY: 0,
    };

    const trailHistory = [];
    const smokeFx = [];
    let fxHadPixels = false;
    let bubbleCounter = 0;

    /**
     * Memunculkan semburan asap cel-shaded bergaya retro anime (putih + bayangan
     * lavender-periwinkle + outline ungu-biru, cincin asap, & garis angin).
     */
    const spawnAnimeSmokeBurst = (
      originX,
      originY,
      dirX,
      dirY,
      depthScale = 1,
      mode = 'dash'
    ) => {
      if (!fxCtx) return;
      const mag = Math.hypot(dirX, dirY) || 1;
      const nx = dirX / mag;
      const ny = dirY / mag;
      const px = -ny;
      const py = nx;
      const s = clamp(depthScale, 0.45, 1.6);
      const baseAngle = Math.atan2(ny, nx);

      // 1. Smoke Ring (cincin asap bergelombang ala anime)
      if (mode === 'dash' || mode === 'spoof') {
        smokeFx.push({
          kind: 'ring',
          x: originX - nx * 10 * s,
          y: originY - ny * 10 * s,
          vx: -nx * (mode === 'spoof' ? 34 : 58) * s,
          vy: -ny * (mode === 'spoof' ? 34 : 58) * s,
          angle: baseAngle,
          radius: (mode === 'spoof' ? 22 : 15) * s,
          maxRadius: (mode === 'spoof' ? 54 : 34) * s,
          age: 0,
          life: mode === 'spoof' ? 0.56 : 0.42,
        });
      }

      // 2. Gumpalan awan asap cel-shaded bertumpuk
      const puffCount = mode === 'spoof' ? 7 : mode === 'dash' ? 5 : 3;
      for (let i = 0; i < puffCount; i++) {
        const spread = (Math.random() - 0.5) * (mode === 'spoof' ? 6.28 : 1.75);
        const speed =
          (mode === 'spoof' ? 55 + Math.random() * 115 : 42 + Math.random() * 98) * s;
        const emitAngle = mode === 'spoof' ? spread : baseAngle + Math.PI + spread;
        const r = (mode === 'brake' ? 7 + Math.random() * 6 : 9 + Math.random() * 10) * s;

        const lobes = [
          { ox: 0, oy: 0, rScale: 1.0 },
          {
            ox: (Math.random() > 0.5 ? 1 : -1) * r * (0.55 + Math.random() * 0.25),
            oy: r * (0.12 + Math.random() * 0.22),
            rScale: 0.68 + Math.random() * 0.16,
          },
          {
            ox: (Math.random() - 0.5) * r * 0.75,
            oy: -r * (0.45 + Math.random() * 0.2),
            rScale: 0.58 + Math.random() * 0.18,
          },
        ];

        smokeFx.push({
          kind: 'puff',
          x: originX + px * (Math.random() - 0.5) * 26 * s - nx * 8 * s,
          y: originY + py * (Math.random() - 0.5) * 22 * s - ny * 8 * s,
          vx: Math.cos(emitAngle) * speed,
          vy: Math.sin(emitAngle) * speed - 12 * s,
          radius: r,
          lobes,
          age: 0,
          life: (mode === 'spoof' ? 0.58 : 0.44) + Math.random() * 0.18,
        });
      }

      // 3. Garis angin retro
      const streakCount = mode === 'brake' ? 1 : 3;
      for (let i = 0; i < streakCount; i++) {
        const side = (Math.random() - 0.5) * 52 * s;
        smokeFx.push({
          kind: 'wind',
          x: originX + px * side,
          y: originY + py * side,
          vx: -nx * (110 + Math.random() * 75) * s,
          vy: -ny * (110 + Math.random() * 75) * s,
          angle: baseAngle,
          length: (18 + Math.random() * 20) * s,
          age: 0,
          life: 0.24 + Math.random() * 0.1,
        });
      }
    };

    const updateAndDrawAnimeSmoke = (dt) => {
      if (!fxCtx || !fxCanvas) return;
      if (smokeFx.length === 0) {
        if (fxHadPixels) {
          fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
          fxHadPixels = false;
        }
        return;
      }

      fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
      fxHadPixels = true;

      const OUTLINE = '#5C63B8';
      const SHADOW_FILL = '#B9C3FF';
      const WHITE_FILL = '#FFFFFF';
      const inv = 1 / FX_PIXEL_RATIO;

      for (let i = smokeFx.length - 1; i >= 0; i--) {
        const p = smokeFx[i];
        p.age += dt;
        if (p.age >= p.life) {
          smokeFx.splice(i, 1);
          continue;
        }

        const t = p.age / p.life;
        const drag = Math.pow(0.06, dt);
        p.vx *= drag;
        p.vy *= drag;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        const popScale =
          t < 0.22
            ? smoothstep(0, 0.22, t) * 1.12
            : t > 0.62
              ? 1.0 - smoothstep(0.62, 1.0, t) * 0.92
              : lerp(1.12, 1.0, (t - 0.22) / 0.4);
        const alpha = t > 0.72 ? 1.0 - (t - 0.72) / 0.28 : 1.0;

        fxCtx.save();
        fxCtx.globalAlpha = clamp(alpha, 0, 1);

        if (p.kind === 'wind') {
          const sx = p.x * inv;
          const sy = p.y * inv;
          const len = p.length * inv * (1 - t * 0.45);
          fxCtx.strokeStyle = t < 0.45 ? WHITE_FILL : SHADOW_FILL;
          fxCtx.lineWidth = 1.25;
          fxCtx.beginPath();
          fxCtx.moveTo(sx, sy);
          fxCtx.lineTo(sx - Math.cos(p.angle) * len, sy - Math.sin(p.angle) * len);
          fxCtx.stroke();
        } else if (p.kind === 'ring') {
          const sx = p.x * inv;
          const sy = p.y * inv;
          const rad = lerp(p.radius, p.maxRadius, 1 - Math.pow(1 - t, 3)) * inv;
          const rx = Math.max(1.5, rad * 0.42);
          const ry = Math.max(2.5, rad);
          const lobes = 8;

          fxCtx.translate(sx, sy);
          fxCtx.rotate(p.angle);

          const traceScallopRing = (scaleR) => {
            fxCtx.beginPath();
            const steps = 28;
            for (let k = 0; k <= steps; k++) {
              const a = (k / steps) * Math.PI * 2;
              const wave = 1 + Math.sin(a * lobes) * 0.12;
              const pxR = Math.cos(a) * rx * wave * scaleR;
              const pyR = Math.sin(a) * ry * wave * scaleR;
              if (k === 0) fxCtx.moveTo(pxR, pyR);
              else fxCtx.lineTo(pxR, pyR);
            }
            fxCtx.closePath();
          };

          const ringThick = Math.max(1.4, (4.8 - t * 2.8) * (inv * 1.1));
          traceScallopRing(1.0);
          fxCtx.strokeStyle = OUTLINE;
          fxCtx.lineWidth = ringThick + 2.2;
          fxCtx.stroke();

          traceScallopRing(1.0);
          fxCtx.strokeStyle = SHADOW_FILL;
          fxCtx.lineWidth = ringThick;
          fxCtx.stroke();

          fxCtx.translate(-0.7, -0.7);
          traceScallopRing(0.98);
          fxCtx.strokeStyle = WHITE_FILL;
          fxCtx.lineWidth = Math.max(1, ringThick * 0.56);
          fxCtx.stroke();
        } else if (p.kind === 'puff') {
          const sx = p.x * inv;
          const sy = p.y * inv;
          const baseR = p.radius * popScale * inv;
          if (baseR > 0.9) {
            fxCtx.fillStyle = OUTLINE;
            for (let k = 0; k < p.lobes.length; k++) {
              const lb = p.lobes[k];
              fxCtx.beginPath();
              fxCtx.arc(
                sx + lb.ox * popScale * inv,
                sy + lb.oy * popScale * inv,
                baseR * lb.rScale + 1.35,
                0,
                Math.PI * 2
              );
              fxCtx.fill();
            }

            fxCtx.fillStyle = SHADOW_FILL;
            for (let k = 0; k < p.lobes.length; k++) {
              const lb = p.lobes[k];
              fxCtx.beginPath();
              fxCtx.arc(
                sx + lb.ox * popScale * inv,
                sy + lb.oy * popScale * inv,
                baseR * lb.rScale,
                0,
                Math.PI * 2
              );
              fxCtx.fill();
            }

            fxCtx.fillStyle = WHITE_FILL;
            for (let k = 0; k < p.lobes.length; k++) {
              const lb = p.lobes[k];
              const lr = baseR * lb.rScale;
              fxCtx.beginPath();
              fxCtx.arc(
                sx + lb.ox * popScale * inv - lr * 0.18,
                sy + lb.oy * popScale * inv - lr * 0.22,
                lr * 0.85,
                0,
                Math.PI * 2
              );
              fxCtx.fill();
            }

            fxCtx.strokeStyle = OUTLINE;
            fxCtx.lineWidth = 1;
            fxCtx.beginPath();
            fxCtx.arc(
              sx - baseR * 0.08,
              sy - baseR * 0.04,
              baseR * 0.45,
              Math.PI * 1.15,
              Math.PI * 1.72
            );
            fxCtx.stroke();
          }
        }

        fxCtx.restore();
      }
    };

    /**
     * Memunculkan speech bubble retro (hanya saat Decoy OFF).
     */
    const spawnBubble = (variant = 'idle') => {
      if (decoyEnabledRef.current) return;
      const list = variant === 'spoof' ? spoofMessagesRef.current : idleMessagesRef.current;
      if (!list || list.length === 0) return;

      let idx = Math.floor(Math.random() * list.length);
      if (list.length > 1 && idx === state.lastMsgIdx) {
        idx = (idx + 1) % list.length;
      }
      state.lastMsgIdx = idx;

      bubbleCounter += 1;
      const vw = typeof window !== 'undefined' ? window.innerWidth : 800;
      // Pilih sisi ekor adaptif (agak kiri / agak kanan) agar selalu menunjuk natural ke kepala hantu
      const tailSide = state.posX > vw * 0.56 ? 'right' : 'left';

      const nextMeta = {
        id: bubbleCounter,
        text: list[idx],
        variant,
        tailSide,
      };
      activeBubbleMetaRef.current = nextMeta;
      setActiveBubble(nextMeta);
      state.bubbleTimer = variant === 'spoof' ? 1.85 : 3.2;
    };

    const clearBubble = () => {
      if (activeBubbleMetaRef.current) {
        activeBubbleMetaRef.current = null;
        setActiveBubble(null);
      }
      state.bubbleTimer = 0;
    };

    const pickRandomRoamTarget = (vw, vh) => {
      const marginX = Math.max(96, vw * 0.14);
      const marginTop = Math.max(130, vh * 0.19);
      const marginBottom = Math.max(150, vh * 0.24);
      return {
        x: lerp(marginX, Math.max(marginX + 10, vw - marginX), Math.random()),
        y: lerp(marginTop, Math.max(marginTop + 10, vh - marginBottom), Math.random()),
        // Kedalaman Z: -0.78 (jauh) .. +0.35 (agak dekat)
        z: lerp(-0.78, 0.35, Math.random()),
      };
    };

    const triggerSpoofSequence = (vw, vh) => {
      clearBubble();
      state.roamMode = 'spoof-prep';
      state.roamTimer = 0.24;
      state.targetX = vw * 0.5 + (Math.random() - 0.5) * Math.min(180, vw * 0.18);
      state.targetY = vh * 0.48 + (Math.random() - 0.5) * 40;
      state.targetZ = 0.96; // Menyerobot dekat ke wajah!
      state.rightBounceProgress = 0.0;
    };

    // Event Listener Interaksi Mouse, Sentuh, dan Resize
    const handlePointerMove = (e) => {
      const pt = e.touches ? e.touches[0] : e;
      if (!pt) return;
      state.pointerX = pt.clientX;
      state.pointerY = pt.clientY;
      state.pointerActive = true;
      state.lastPointerMoveTime = performance.now() / 1000;
    };

    const handlePointerDown = (e) => {
      soundEngine.unlock();
      if (e.target && e.target.closest && e.target.closest('[data-ghost-ui="true"]')) {
        return;
      }

      const pt = e.touches ? e.touches[0] : e;
      if (pt) {
        state.pointerX = pt.clientX;
        state.pointerY = pt.clientY;
        state.pointerActive = true;
        state.lastPointerMoveTime = performance.now() / 1000;
      }

      if (decoyEnabledRef.current) {
        // Saat Decoy ON: klik membuat si hantu melompat lucu
        state.rightBounceProgress = 0.0;
        soundEngine.playBounce(soundEnabledRef.current);
      } else {
        // Saat Decoy OFF: klik langsung memicu aksi spoof menyerobot maju!
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        if (state.roamMode !== 'spoof-lunge' && state.roamMode !== 'spoof-prep') {
          triggerSpoofSequence(vw, vh);
        }
      }
    };

    const handleResize = () => {
      resizeFxCanvas();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      state.posX = clamp(state.posX, 64, vw - 64);
      state.posY = clamp(state.posY, 80, vh - 110);
    };

    window.addEventListener('mousemove', handlePointerMove, { passive: true });
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('touchstart', handlePointerDown, { passive: true });
    window.addEventListener('touchmove', handlePointerMove, { passive: true });
    window.addEventListener('resize', handleResize);

    /**
     * Merender 1 frame sprite hantu pixel-art (112x112) dengan:
     * - 5-tone Bayer 2x2 ordered dithering (tanpa border hitam!)
     * - Lipatan kain bergaya ubur-ubur + inersia kecepatan
     * - Rongga bawah gelap lembut + bayangan dithered di bawah
     * - Mata oval ekspresif yang melirik, berkedip, dan membesar saat spoof
     */
    const renderGhostPixelFrame = ({
      t,
      bobOffset,
      trailX,
      flareVert,
      gazeYaw,
      gazePitch,
      blinkScaleY,
      eyeWideFactor,
      palette,
    }) => {
      data.fill(0);

      const cx = 56;
      const headCenterY = 34 + bobOffset;
      const headR = 17.5;
      const skirtTopY = headCenterY;
      const hemBaseY = 79 + bobOffset;
      const shadowCy = 95.5;
      const shadowRx = clamp(18.5 - bobOffset * 0.65, 11, 22);
      const shadowRy = clamp(4.2 - bobOffset * 0.14, 2.4, 5.2);

      // 1. Bayangan retro dithered di bawah hantu
      for (let y = Math.floor(shadowCy - shadowRy - 2); y <= Math.ceil(shadowCy + shadowRy + 2); y++) {
        if (y < 0 || y >= GRID_SIZE) continue;
        const bayerRow = BAYER_2X2[y & 1];
        for (let x = Math.floor(cx - shadowRx - 2); x <= Math.ceil(cx + shadowRx + 2); x++) {
          if (x < 0 || x >= GRID_SIZE) continue;
          const dx = (x - cx) / shadowRx;
          const dy = (y - shadowCy) / shadowRy;
          const d2 = dx * dx + dy * dy;
          if (d2 < 1.0) {
            const strength = (1.0 - d2) * 0.72;
            if (strength > bayerRow[x & 1] * 0.85) {
              const pIdx = (y * GRID_SIZE + x) * 4;
              data[pIdx] = 10;
              data[pIdx + 1] = 12;
              data[pIdx + 2] = 24;
              data[pIdx + 3] = strength > 0.45 ? 155 : 95;
            }
          }
        }
      }

      // 2. Rongga bawah (hollow underside) yang mengintip lembut di balik tepi kain
      for (let y = Math.floor(hemBaseY - 8); y <= Math.ceil(hemBaseY + 11); y++) {
        if (y < 0 || y >= GRID_SIZE) continue;
        const bayerRow = BAYER_2X2[y & 1];
        for (let x = 22; x < 90; x++) {
          const flex = smoothstep(skirtTopY, hemBaseY, y);
          const lagX = trailX * flex;
          const relX = x - (cx + lagX);
          const halfW = headR + 12.5 * Math.pow(flex, 1.15);
          if (Math.abs(relX) > halfW * 0.82) continue;

          const nx = relX / Math.max(1, halfW);
          // Gelombang rongga bawah simetris dari tengah ke tepi & mengikuti arah inersia kain
          const backDragSkew = clamp(trailX * 0.03, -0.35, 0.35) * flex;
          const backPhase = (nx - gazeYaw * 0.12) * Math.PI * 2.5 - backDragSkew;
          const backWave =
            Math.cos(backPhase + Math.PI) * 2.4 +
            Math.cos(Math.abs(nx) * 4.2 - t * 2.1) * 1.45;
          const bottomLimit = hemBaseY + 4.4 + backWave * 0.65 - nx * nx * 2.6;

          if (y <= bottomLimit && y >= hemBaseY - 7) {
            const shade = clamp((bottomLimit - y) / 9.5, 0, 1);
            if (shade + bayerRow[x & 1] * 0.25 > 0.14) {
              const pIdx = (y * GRID_SIZE + x) * 4;
              data[pIdx] = palette.cavity[0];
              data[pIdx + 1] = palette.cavity[1];
              data[pIdx + 2] = palette.cavity[2];
              data[pIdx + 3] = 255;
            }
          }
        }
      }

      // 3. Badan utama hantu (kubah bulat + kain bergelombang ubur-ubur + shading 5-tone)
      const topLimitY = Math.max(2, Math.floor(headCenterY - headR - 3));
      const botLimitY = Math.min(GRID_SIZE - 2, Math.ceil(hemBaseY + 12));

      for (let y = topLimitY; y <= botLimitY; y++) {
        const bayerRow = BAYER_2X2[y & 1];
        const vNorm = clamp((y - (headCenterY - headR)) / (hemBaseY - (headCenterY - headR)), 0, 1.25);
        const flex = Math.pow(smoothstep(0.28, 1.0, vNorm), 1.45);
        const lagX = trailX * flex;

        let halfWidth = 0;
        if (y < headCenterY) {
          const dy = headCenterY - y;
          if (dy > headR) continue;
          halfWidth = Math.sqrt(Math.max(0, headR * headR - dy * dy));
        } else {
          const u = clamp((y - headCenterY) / (hemBaseY - headCenterY), 0, 1.25);
          const bellPulse = Math.sin(t * 2.4 - u * 3.6) * 1.65 * flex;
          const flare = 13.8 * Math.pow(u, 1.28) + bellPulse + flareVert * flex;
          halfWidth = headR + flare;
        }

        const minX = Math.max(2, Math.floor(cx + lagX - halfWidth - 2));
        const maxX = Math.min(GRID_SIZE - 3, Math.ceil(cx + lagX + halfWidth + 2));

        for (let x = minX; x <= maxX; x++) {
          const relX = x - (cx + lagX);
          if (Math.abs(relX) > halfWidth) continue;

          const nx = clamp(relX / Math.max(0.001, halfWidth), -1, 1);

          // Lipatan kain tertanam secara fisik pada tubuh hantu:
          // - Saat diam: menggantung simetris & berdenyut lembut dari tengah keluar ala ubur-ubur
          // - Saat bergerak ke kiri (trailX > 0): lipatan ikut melengkung tertinggal ke kanan
          // - Saat bergerak ke kanan (trailX < 0): lipatan ikut melengkung tertinggal ke kiri
          const bodyTurnShift = gazeYaw * 0.16;
          const dragSkew = clamp(trailX * 0.036, -0.4, 0.4) * flex;
          const foldPhase = (nx - bodyTurnShift) * Math.PI * 2.5 - dragSkew;

          // Profil hem bergelombang (sinkron 1:1 dengan lipatan kain vertikal, tanpa bergeser searah)
          if (y > headCenterY + 14) {
            const radialBreath = Math.sin(t * 2.4 - Math.abs(nx) * 2.6);
            const hemWave =
              Math.cos(foldPhase) * (3.6 + radialBreath * 0.85) +
              Math.cos(Math.abs(nx) * Math.PI * 2.0 - t * 2.0) * 1.15;
            const localHemY = hemBaseY + hemWave * smoothstep(0.55, 1.0, vNorm) - nx * nx * 2.2;
            if (y > localHemY) continue;
          }

          // Estimasi normal 3D semu + kedalaman lipatan kain (pleat folds)
          const nz = Math.sqrt(Math.max(0.04, 1 - nx * nx));
          const ny =
            y < headCenterY ? clamp((y - headCenterY) / headR, -1, 0) : -0.08 + flex * 0.12;

          // 5 lipatan vertikal lembut yang berdenyut dari atas ke bawah (tidak berjalan ke kanan terus)
          const foldStrength = smoothstep(0.32, 0.95, vNorm);
          const pleatPulse = 1.0 + Math.sin(t * 2.4 - vNorm * 3.4) * 0.16;
          const foldVal = Math.cos(foldPhase) * foldStrength * pleatPulse;
          const foldNormalShift = -Math.sin(foldPhase) * 0.36 * foldStrength * pleatPulse;

          // Cahaya studio lembut dari kiri-atas + rim light tipis di kanan
          const lx = -0.52;
          const ly = -0.56;
          const lz = 0.64;
          const diffuse = clamp((nx + foldNormalShift) * lx + ny * ly + nz * lz, 0, 1);
          const rim = Math.pow(1 - nz, 2.2) * (nx > 0 ? 0.32 : 0.16);
          const valleyAO = Math.max(0, -foldVal) * 0.24;
          const hemLift = smoothstep(0.84, 1.0, vNorm) * 0.08;

          const lum = clamp(0.24 + diffuse * 0.72 + rim - valleyAO + hemLift, 0, 0.999);
          const ramp = palette.ramp;
          const scaled = lum * (ramp.length - 1);
          const baseBand = Math.floor(scaled);
          const frac = scaled - baseBand;
          const bayer = bayerRow[x & 1];
          const band =
            frac > 0.16 + bayer * 0.68 ? Math.min(ramp.length - 1, baseBand + 1) : baseBand;

          const col = ramp[band];
          const pIdx = (y * GRID_SIZE + x) * 4;
          data[pIdx] = col[0];
          data[pIdx + 1] = col[1];
          data[pIdx + 2] = col[2];
          data[pIdx + 3] = 255;
        }
      }

      // 4. Mata oval pixel ekspresif di kubah kepala (glancing + blinking + spoof widen)
      const eyeOffsetX = gazeYaw * 5.2;
      const eyeOffsetY = gazePitch * 2.8;
      const eyeBaseY = headCenterY + 2.6 + eyeOffsetY;
      const eyeRx = 3.1 * eyeWideFactor;
      const eyeRy = Math.max(0.75, 5.25 * blinkScaleY * eyeWideFactor);

      const eyeCenters = [
        cx - 5.1 + eyeOffsetX,
        cx + 5.1 + eyeOffsetX,
      ];

      for (let e = 0; e < eyeCenters.length; e++) {
        const ecx = eyeCenters[e];
        const ecy = eyeBaseY;
        const minEX = Math.max(0, Math.floor(ecx - eyeRx - 1));
        const maxEX = Math.min(GRID_SIZE - 1, Math.ceil(ecx + eyeRx + 1));
        const minEY = Math.max(0, Math.floor(ecy - eyeRy - 1));
        const maxEY = Math.min(GRID_SIZE - 1, Math.ceil(ecy + eyeRy + 1));

        for (let y = minEY; y <= maxEY; y++) {
          for (let x = minEX; x <= maxEX; x++) {
            const dx = (x - ecx) / eyeRx;
            const dy = (y - ecy) / eyeRy;
            if (dx * dx + dy * dy <= 1.0) {
              const pIdx = (y * GRID_SIZE + x) * 4;
              if (data[pIdx + 3] === 0) continue; // Pastikan mata tetap berada di dalam siluet kepala

              // Kilau mata pixel mungil di kiri-atas saat mata terbuka
              const isGlint =
                blinkScaleY > 0.55 &&
                Math.abs(x - Math.round(ecx - eyeRx * 0.32)) <= 0.5 &&
                Math.abs(y - Math.round(ecy - eyeRy * 0.34)) <= 0.5;

              const col = isGlint ? palette.eyeGlint : palette.eyeDark;
              data[pIdx] = col[0];
              data[pIdx + 1] = col[1];
              data[pIdx + 2] = col[2];
              data[pIdx + 3] = 255;
            }
          }
        }
      }

      ctx.putImageData(imageData, 0, 0);
    };

    // Main 60fps Animation Loop
    let rafId = null;
    let lastTime = performance.now();
    const startTime = lastTime;

    const animate = (now) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const elapsed = (now - startTime) / 1000;

      const vw = window.innerWidth;
      const vh = window.innerHeight;

      // Transisi warna hantu halus
      const goalRgb = targetRgbRef.current;
      const colorLerp = Math.min(1, dt * 8);
      currentRgb[0] = lerp(currentRgb[0], goalRgb[0], colorLerp);
      currentRgb[1] = lerp(currentRgb[1], goalRgb[1], colorLerp);
      currentRgb[2] = lerp(currentRgb[2], goalRgb[2], colorLerp);

      // Update timer speech bubble (hanya saat Decoy OFF)
      if (!decoyEnabledRef.current && state.bubbleTimer > 0) {
        state.bubbleTimer -= dt;
        if (state.bubbleTimer <= 0) {
          clearBubble();
        }
      }

      let isSpoofClose = false;
      let isDashMotion = false;

      // ======================================================================
      // CABANG 1: MODE DECOY ON (Cursor-Follow dengan Fisika Pegas & Refleks)
      // ======================================================================
      if (decoyEnabledRef.current) {
        state.targetZ = 0.0;
        state.posZ = lerp(state.posZ, 0.0, Math.min(1, dt * 5));
        state.velZ = 0;

        const idlePointerSec = now / 1000 - state.lastPointerMoveTime;
        const desiredX = state.pointerActive
          ? clamp(state.pointerX + 44, 72, vw - 72)
          : vw * 0.5 + Math.sin(elapsed * 0.9) * 110;
        const desiredY = state.pointerActive
          ? clamp(state.pointerY - 38, 76, vh - 125)
          : vh * 0.44 + Math.sin(elapsed * 1.4) * 26;

        const dx = desiredX - state.posX;
        const dy = desiredY - state.posY;
        const distToGoal = Math.hypot(dx, dy);

        // Refleks cepat otomatis jika kursor digeser jauh secara mendadak
        const reflexiveBoost = distToGoal > 165 ? 2.15 : 1.0;
        if (distToGoal > 260 && elapsed - state.lastPointerZipSfx > 0.55) {
          state.lastPointerZipSfx = elapsed;
          soundEngine.playZip(soundEnabledRef.current);
          spawnAnimeSmokeBurst(state.posX, state.posY, dx, dy, 1.0, 'dash');
        }

        const stiffness = 24 * reflexiveBoost;
        const damping = 7.4;
        state.velX += (dx * stiffness - state.velX * damping) * dt;
        state.velY += (dy * stiffness - state.velY * damping) * dt;
        state.posX += state.velX * dt;
        state.posY += state.velY * dt;

        // Mata melirik ke arah kursor saat mengejar; kembali melirik kanan-kiri saat kursor diam
        if (state.pointerActive && idlePointerSec < 1.35) {
          const lookDx = state.pointerX - state.posX;
          const lookDy = state.pointerY - state.posY;
          const nextYaw = clamp(lookDx / 120, -1, 1);
          // Jika baru menoleh ke kanan tajam, picu pantulan lucu
          if (nextYaw > 0.45 && state.targetGazeYaw <= 0.35 && state.rightBounceProgress >= 0.95) {
            state.rightBounceProgress = 0.0;
          }
          state.targetGazeYaw = nextYaw;
          state.targetGazePitch = clamp(lookDy / 140, -0.7, 0.7);
        } else {
          state.gazeTimer -= dt;
          if (state.gazeTimer <= 0) {
            state.gazeIndex = (state.gazeIndex + 1) % gazeSequence.length;
            const step = gazeSequence[state.gazeIndex];
            state.targetGazeYaw = step.yaw;
            state.targetGazePitch = step.pitch;
            state.gazeTimer = step.hold + (Math.random() - 0.5) * 0.5;
            if (step.yaw > 0.4) {
              state.rightBounceProgress = 0.0;
            }
          }
        }
      } else {
        // ====================================================================
        // CABANG 2: MODE DECOY OFF (Jelajah 2.5D X/Y/Z, Snap-Dash & Spoof!)
        // ====================================================================
        if (state.roamMode === 'idle') {
          state.roamTimer -= dt;
          // Perlambat sisa kecepatan dengan halus sambil melayang santai
          const damp = Math.pow(0.05, dt);
          state.velX *= damp;
          state.velY *= damp;
          state.velZ *= damp;
          state.posX += state.velX * dt;
          state.posY += state.velY * dt;
          state.posZ += state.velZ * dt;

          // Melirik kanan-kiri ekspresif saat idle
          state.gazeTimer -= dt;
          if (state.gazeTimer <= 0) {
            state.gazeIndex = (state.gazeIndex + 1) % gazeSequence.length;
            const step = gazeSequence[state.gazeIndex];
            state.targetGazeYaw = step.yaw;
            state.targetGazePitch = step.pitch;
            state.gazeTimer = step.hold + (Math.random() - 0.5) * 0.45;
            if (step.yaw > 0.4) {
              state.rightBounceProgress = 0.0;
              soundEngine.playBounce(soundEnabledRef.current);
            }
          }

          if (state.roamTimer <= 0) {
            const roll = Math.random();
            if (roll < 0.24) {
              // 24% peluang menyerobot maju ke layar (spoof lunge)
              triggerSpoofSequence(vw, vh);
            } else if (roll < 0.68) {
              // 44% peluang refleks super cepat (dash-prep -> snap-dash)
              clearBubble();
              const nextPt = pickRandomRoamTarget(vw, vh);
              state.targetX = nextPt.x;
              state.targetY = nextPt.y;
              state.targetZ = nextPt.z;
              state.roamMode = 'dash-prep';
              state.roamTimer = 0.14;
            } else {
              // 32% peluang melayang santai menuju titik baru
              clearBubble();
              const nextPt = pickRandomRoamTarget(vw, vh);
              state.targetX = nextPt.x;
              state.targetY = nextPt.y;
              state.targetZ = nextPt.z;
              state.roamMode = 'glide';
              state.roamTimer = 2.1 + Math.random() * 1.1;
            }
          }
        } else if (state.roamMode === 'glide') {
          state.roamTimer -= dt;
          const dx = state.targetX - state.posX;
          const dy = state.targetY - state.posY;
          const dz = state.targetZ - state.posZ;

          state.velX += (dx * 4.5 - state.velX * 3.6) * dt;
          state.velY += (dy * 4.5 - state.velY * 3.6) * dt;
          state.velZ += (dz * 3.8 - state.velZ * 3.4) * dt;

          state.posX += state.velX * dt;
          state.posY += state.velY * dt;
          state.posZ += state.velZ * dt;

          state.targetGazeYaw = clamp(state.velX / 160, -1, 1);
          state.targetGazePitch = clamp(state.velY / 180, -0.5, 0.5);

          if (state.roamTimer <= 0 || Math.hypot(dx, dy) < 22) {
            state.roamMode = 'idle';
            state.roamTimer = 2.3 + Math.random() * 1.8;
            if (Math.random() < 0.72) spawnBubble('idle');
          }
        } else if (state.roamMode === 'dash-prep') {
          // Antisipasi singkat (mundur sedikit sebelum melesat cepat)
          state.roamTimer -= dt;
          const dx = state.targetX - state.posX;
          const dy = state.targetY - state.posY;
          const len = Math.hypot(dx, dy) || 1;
          state.posX -= (dx / len) * 65 * dt;
          state.posY -= (dy / len) * 65 * dt;
          state.targetGazeYaw = clamp(dx / 100, -1, 1);
          state.targetGazePitch = clamp(dy / 140, -0.5, 0.5);

          if (state.roamTimer <= 0) {
            state.dashFromX = state.posX;
            state.dashFromY = state.posY;
            state.dashFromZ = state.posZ;
            state.dashElapsed = 0;
            state.dashDuration = 0.145; // Super cepat ~145ms ("ngejreng brung!")
            state.roamMode = 'snap-dash';
            soundEngine.playZip(soundEnabledRef.current);
            spawnAnimeSmokeBurst(
              state.posX,
              state.posY,
              state.targetX - state.posX,
              state.targetY - state.posY,
              Math.pow(2.05, clamp(state.posZ, -1, 1.15)),
              'dash'
            );
          }
        } else if (state.roamMode === 'snap-dash') {
          isDashMotion = true;
          state.dashElapsed += dt;
          const p = Math.min(1, state.dashElapsed / state.dashDuration);
          const ease = 1 - Math.pow(1 - p, 4) + Math.sin(p * Math.PI) * 0.04;

          const prevX = state.posX;
          const prevY = state.posY;
          const prevZ = state.posZ;

          state.posX = lerp(state.dashFromX, state.targetX, ease);
          state.posY = lerp(state.dashFromY, state.targetY, ease);
          state.posZ = lerp(state.dashFromZ, state.targetZ, ease);

          state.velX = (state.posX - prevX) / Math.max(dt, 0.001);
          state.velY = (state.posY - prevY) / Math.max(dt, 0.001);
          state.velZ = (state.posZ - prevZ) / Math.max(dt, 0.001);

          state.targetGazeYaw = clamp(state.velX / 220, -1, 1);
          state.targetGazePitch = clamp(state.velY / 240, -0.5, 0.5);

          if (p >= 1) {
            spawnAnimeSmokeBurst(
              state.posX,
              state.posY + 14,
              -state.velX,
              -state.velY,
              Math.pow(2.05, clamp(state.posZ, -1, 1.15)),
              'brake'
            );
            state.velX *= 0.24;
            state.velY *= 0.24;
            state.velZ *= 0.24;
            state.roamMode = 'idle';
            state.roamTimer = 2.4 + Math.random() * 1.8;
            if (Math.random() < 0.72) spawnBubble('idle');
          }
        } else if (state.roamMode === 'spoof-prep') {
          // Ancang-ancang mundur ke belakang sejenak sebelum menyerobot ke wajah
          state.roamTimer -= dt;
          state.posZ = lerp(state.posZ, -0.58, Math.min(1, dt * 11));
          state.posY += 18 * dt;
          state.targetGazeYaw = 0;
          state.targetGazePitch = -0.15;

          if (state.roamTimer <= 0) {
            state.dashFromX = state.posX;
            state.dashFromY = state.posY;
            state.dashFromZ = state.posZ;
            state.dashElapsed = 0;
            state.dashDuration = 0.16;
            state.roamMode = 'spoof-lunge';
            soundEngine.playSpoofLunge(soundEnabledRef.current);
            spawnAnimeSmokeBurst(state.posX, state.posY, 0, -1, 0.85, 'spoof');
          }
        } else if (state.roamMode === 'spoof-lunge') {
          isDashMotion = true;
          isSpoofClose = true;
          state.dashElapsed += dt;
          const p = Math.min(1, state.dashElapsed / state.dashDuration);
          const ease = 1 - Math.pow(1 - p, 4) + Math.sin(p * Math.PI) * 0.06;

          const prevX = state.posX;
          const prevY = state.posY;
          const prevZ = state.posZ;

          state.posX = lerp(state.dashFromX, state.targetX, ease);
          state.posY = lerp(state.dashFromY, state.targetY, ease);
          state.posZ = lerp(state.dashFromZ, state.targetZ, ease);

          state.velX = (state.posX - prevX) / Math.max(dt, 0.001);
          state.velY = (state.posY - prevY) / Math.max(dt, 0.001);
          state.velZ = (state.posZ - prevZ) / Math.max(dt, 0.001);

          state.targetGazeYaw = 0;
          state.targetGazePitch = 0.06;

          if (p >= 1) {
            state.velX *= 0.15;
            state.velY *= 0.15;
            state.velZ = 1.4;
            state.roamMode = 'spoof-hold';
            state.roamTimer = 1.35;
            spawnAnimeSmokeBurst(state.posX, state.posY + 18, 0, 1, 1.45, 'spoof');
            spawnBubble('spoof');
          }
        } else if (state.roamMode === 'spoof-hold') {
          isSpoofClose = true;
          state.roamTimer -= dt;
          state.velZ += ((state.targetZ - state.posZ) * 35 - state.velZ * 7) * dt;
          state.posZ += state.velZ * dt;
          state.targetGazeYaw = Math.sin(elapsed * 8) * 0.22;
          state.targetGazePitch = 0.04;

          if (state.roamTimer <= 0) {
            const retreatPt = pickRandomRoamTarget(vw, vh);
            state.dashFromX = state.posX;
            state.dashFromY = state.posY;
            state.dashFromZ = state.posZ;
            state.targetX = retreatPt.x;
            state.targetY = retreatPt.y;
            state.targetZ = clamp(retreatPt.z, -0.45, 0.1);
            state.dashElapsed = 0;
            state.dashDuration = 0.19;
            state.roamMode = 'spoof-retreat';
            soundEngine.playZip(soundEnabledRef.current);
            spawnAnimeSmokeBurst(
              state.posX,
              state.posY,
              state.targetX - state.posX,
              state.targetY - state.posY,
              1.25,
              'dash'
            );
          }
        } else if (state.roamMode === 'spoof-retreat') {
          isDashMotion = true;
          state.dashElapsed += dt;
          const p = Math.min(1, state.dashElapsed / state.dashDuration);
          const ease = 1 - Math.pow(1 - p, 3);

          const prevX = state.posX;
          const prevY = state.posY;
          const prevZ = state.posZ;

          state.posX = lerp(state.dashFromX, state.targetX, ease);
          state.posY = lerp(state.dashFromY, state.targetY, ease);
          state.posZ = lerp(state.dashFromZ, state.targetZ, ease);

          state.velX = (state.posX - prevX) / Math.max(dt, 0.001);
          state.velY = (state.posY - prevY) / Math.max(dt, 0.001);
          state.velZ = (state.posZ - prevZ) / Math.max(dt, 0.001);

          if (p >= 1) {
            state.velX *= 0.2;
            state.velY *= 0.2;
            state.velZ = 0;
            state.roamMode = 'idle';
            state.roamTimer = 2.2 + Math.random() * 1.4;
          }
        }
      }

      // Haluskan tatapan mata
      const gazeLerp = Math.min(1, dt * 8.5);
      state.currentGazeYaw = lerp(state.currentGazeYaw, state.targetGazeYaw, gazeLerp);
      state.currentGazePitch = lerp(state.currentGazePitch, state.targetGazePitch, gazeLerp);

      // Kurva bounce ceria saat melirik ke kanan / diklik
      let rightHopPx = 0;
      let rightTiltDeg = 0;
      let rightStretch = 0;
      if (state.rightBounceProgress < 1.0) {
        state.rightBounceProgress = Math.min(1.0, state.rightBounceProgress + dt * 1.65);
        const p = state.rightBounceProgress;
        const env = Math.sin(p * Math.PI);
        const damped = Math.sin(p * Math.PI * 2.0) * Math.exp(-p * 2.2);
        rightHopPx = -(env * 14 + damped * 4.5);
        rightTiltDeg = env * 6.5;
        rightStretch = Math.sin(p * Math.PI * 2.0) * Math.exp(-p * 2.6) * 0.07;
      }

      // Kedipan natural + occasional double-blink
      let blinkScaleY = 1.0;
      if (state.blinkPhase >= 0) {
        state.blinkPhase += dt * 5.6;
        if (state.blinkPhase >= 1.0) {
          if (state.pendingDoubleBlink) {
            state.pendingDoubleBlink = false;
            state.blinkPhase = 0.0;
          } else {
            state.blinkPhase = -1;
            state.blinkCooldown = 2.2 + Math.random() * 2.8;
          }
        } else {
          const bp = state.blinkPhase;
          const closeAmt = bp < 0.42 ? smoothstep(0, 0.42, bp) : 1.0 - smoothstep(0.42, 1.0, bp);
          blinkScaleY = 1.0 - closeAmt * 0.92;
        }
      } else {
        state.blinkCooldown -= dt;
        if (state.blinkCooldown <= 0 && !isSpoofClose) {
          state.blinkPhase = 0.0;
          state.pendingDoubleBlink = Math.random() < 0.24;
        }
      }

      // Hitung inersia halus untuk gerakan kain ubur-ubur
      const velSmooth = Math.min(1, dt * 7.5);
      state.smoothVelX = lerp(state.smoothVelX, state.velX, velSmooth);
      state.smoothVelY = lerp(state.smoothVelY, state.velY, velSmooth);

      const clampedZ = clamp(state.posZ, -0.95, 1.15);
      const depthScale = Math.pow(2.05, clampedZ);
      const fogFactor = clampedZ < 0 ? clamp(-clampedZ * 0.42, 0, 0.42) : 0;

      const palette = buildRetroGhostPalette(currentRgb, fogFactor);
      const floatBob = Math.sin(elapsed * 2.4) * 3.2 + Math.abs(Math.sin(elapsed * 1.2)) * 1.4;
      const trailX = clamp(-state.smoothVelX * 0.018, -11.5, 11.5);
      const flareVert = clamp(-state.smoothVelY * 0.008, -3.5, 4.0);
      const eyeWideFactor = isSpoofClose ? 1.24 : 1.0;

      renderGhostPixelFrame({
        t: elapsed,
        bobOffset: floatBob + rightHopPx * 0.22,
        trailX,
        flareVert,
        gazeYaw: state.currentGazeYaw,
        gazePitch: state.currentGazePitch,
        blinkScaleY,
        eyeWideFactor,
        palette,
      });

      // Transformasi sprite utama (skala perspektif Z + stretch gerak cepat + tilt)
      const speed = Math.hypot(state.velX, state.velY);
      const dashStretch = clamp(speed / 2200, 0, 0.22);
      const tiltDeg = clamp(state.smoothVelX * 0.022, -16, 16) + rightTiltDeg;
      const scaleX = depthScale * (1 + dashStretch - rightStretch * 0.5);
      const scaleY = depthScale * (1 - dashStretch * 0.45 + rightStretch);
      const renderY = state.posY + rightHopPx * depthScale;

      wrapper.style.transform = `translate3d(${state.posX.toFixed(1)}px, ${renderY.toFixed(1)}px, 0) rotate(${tiltDeg.toFixed(2)}deg) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
      wrapper.style.zIndex = clampedZ > 0.35 ? '25' : '20';

      // Motion-blur afterimage trail saat bergerak cepat / snap-dash / spoof lunge
      trailHistory.unshift({
        x: state.posX,
        y: renderY,
        rot: tiltDeg,
        sx: scaleX,
        sy: scaleY,
        speed,
      });
      if (trailHistory.length > TRAIL_COUNT + 1) {
        trailHistory.pop();
      }

      const showTrail = isDashMotion || speed > 310;
      for (let i = 0; i < TRAIL_COUNT; i++) {
        const tWrap = trailWrapRefs.current[i];
        const tCanvas = trailCanvasRefs.current[i];
        const snap = trailHistory[i + 1];
        if (!tWrap || !tCanvas) continue;

        if (showTrail && snap) {
          const tCtx = tCanvas.getContext('2d');
          if (tCtx) {
            tCtx.clearRect(0, 0, GRID_SIZE, GRID_SIZE);
            tCtx.drawImage(canvas, 0, 0);
          }
          const alpha = clamp((speed / 950) * (0.36 - i * 0.08), 0, 0.38);
          tWrap.style.opacity = alpha.toFixed(2);
          tWrap.style.transform = `translate3d(${snap.x.toFixed(1)}px, ${snap.y.toFixed(1)}px, 0) rotate(${snap.rot.toFixed(2)}deg) scale(${snap.sx.toFixed(3)}, ${snap.sy.toFixed(3)})`;
        } else {
          tWrap.style.opacity = '0';
        }
      }

      // Garis speedline tipis saat snap-dash
      if (streakRef.current) {
        if (showTrail && speed > 420) {
          const angle = Math.atan2(state.velY, state.velX) * (180 / Math.PI);
          streakRef.current.style.opacity = clamp(speed / 1200, 0, 0.72).toFixed(2);
          streakRef.current.style.transform = `translate3d(${(state.posX - 86).toFixed(1)}px, ${renderY.toFixed(1)}px, 0) rotate(${angle.toFixed(1)}deg) scaleX(${clamp(speed / 700, 0.7, 1.8).toFixed(2)})`;
        } else {
          streakRef.current.style.opacity = '0';
        }
      }

      // Selalu posisikan speech bubble tepat di atas kepala si hantu dengan skala perspektif 2.5D
      // (jauh = kecil, dekat = besar), dengan ujung ekor segitiga terkunci menunjuk ke kepala
      if (bubbleWrapRef.current && activeBubbleMetaRef.current) {
        const isWide = vw >= 640;
        const bubbleW = isWide ? 224 : 204;
        const bubbleH = isWide ? 100 : 91;
        const tailSide = activeBubbleMetaRef.current.tailSide === 'right' ? 'right' : 'left';
        const tipRatioX =
          tailSide === 'right'
            ? RETRO_BUBBLE_MASKS.tipRightRatioX
            : RETRO_BUBBLE_MASKS.tipLeftRatioX;

        const bubbleScale = clamp(depthScale, 0.48, 1.36);
        const headOffset = 58 * depthScale;

        const anchorX = state.posX + (tailSide === 'left' ? 10 : -10) * depthScale;
        const anchorY = renderY - headOffset;

        const scaledLeftOverhang = bubbleW * tipRatioX * bubbleScale;
        const scaledRightOverhang = bubbleW * (1 - tipRatioX) * bubbleScale;
        const minAnchorX = 12 + scaledLeftOverhang;
        const maxAnchorX = vw - 12 - scaledRightOverhang;
        const clampedAnchorX = clamp(anchorX, minAnchorX, Math.max(minAnchorX, maxAnchorX));

        const scaledH = bubbleH * bubbleScale;
        const minAnchorY = 12 + scaledH;
        const maxAnchorY = vh - 120;
        const clampedAnchorY = clamp(anchorY, minAnchorY, Math.max(minAnchorY, maxAnchorY));

        const finalBx = clampedAnchorX - bubbleW * tipRatioX;
        const finalBy = clampedAnchorY - bubbleH;

        const bubbleDepthOpacity = clampedZ < -0.15 ? Math.max(0.68, 1 + clampedZ * 0.28) : 1;

        bubbleWrapRef.current.style.opacity = bubbleDepthOpacity.toFixed(2);
        bubbleWrapRef.current.style.transform = `translate3d(${finalBx.toFixed(1)}px, ${finalBy.toFixed(1)}px, 0) scale(${bubbleScale.toFixed(3)})`;
      }

      // Update & gambar kanvas FX asap cel-shaded retro anime
      updateAndDrawAnimeSmoke(dt);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('touchmove', handlePointerMove);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return (
    <>
      <RetroPixelCanvasAtom
        wrapperRef={wrapperRef}
        canvasRef={canvasRef}
        fxCanvasRef={fxCanvasRef}
        trailWrapRefs={trailWrapRefs}
        trailCanvasRefs={trailCanvasRefs}
        streakRef={streakRef}
      />
      <RetroCloudBubbleAtom
        bubble={activeBubble}
        bubbleWrapRef={bubbleWrapRef}
        soundEngine={soundEngineRef.current}
        soundEnabled={soundEnabled}
      />
    </>
  );
}

/**
 * ============================================================================
 * ERROR BOUNDARY & MINIMAL APPLICATION SHELL
 * ============================================================================
 */
class RetroGhostErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex items-center justify-center w-full h-screen bg-[#161a2e] text-slate-300 font-mono text-sm p-6 text-center">
          Gagal merender komponen Cute Retro Ghost di browser ini.
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [ghostColor, setGhostColor] = useState(GHOST_COLOR_PRESETS[0].hex);
  const [decoyEnabled, setDecoyEnabled] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const handleColorChange = useCallback((nextHex) => {
    setGhostColor(nextHex);
  }, []);

  const handleToggleDecoy = useCallback(() => {
    setDecoyEnabled((prev) => !prev);
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => !prev);
  }, []);

  return (
    <RetroGhostErrorBoundary>
      <style>{`
        @keyframes retroBubblePop {
          0% { opacity: 0; transform: scale(0.76) translateY(8px); }
          65% { opacity: 1; transform: scale(1.04) translateY(-2px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes retroBubbleFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-3px); }
        }
        @keyframes retroKineticChar {
          0% { opacity: 0; transform: translateY(4px) scale(0.86); }
          60% { opacity: 1; transform: translateY(-2px) scale(1.08); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        .retro-bubble-pop {
          animation: retroBubblePop 230ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .retro-bubble-float {
          animation: retroBubbleFloat 2.8s ease-in-out infinite;
        }
        .retro-kinetic-char {
          animation: retroKineticChar 190ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
      `}</style>

      <main
        className="relative w-full h-screen min-h-[520px] overflow-hidden select-none"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, #23294a 0%, #181c33 58%, #101324 100%)',
        }}
      >
        {/* Satu Komponen Organism: Cute Retro Floating Ghost */}
        <RetroGhostOrganism
          color={ghostColor}
          decoyEnabled={decoyEnabled}
          soundEnabled={soundEnabled}
        />

        <div className="fixed bottom-6 sm:bottom-8 left-1/2 -translate-x-1/2 z-50 px-3 w-full max-w-fit">
          <GhostColorControl
            color={ghostColor}
            onChange={handleColorChange}
            decoyEnabled={decoyEnabled}
            onToggleDecoy={handleToggleDecoy}
            soundEnabled={soundEnabled}
            onToggleSound={handleToggleSound}
          />
        </div>
      </main>
    </RetroGhostErrorBoundary>
  );
}