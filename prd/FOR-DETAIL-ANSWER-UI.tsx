import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';

// ============================================================================
// 1. CONSTANTS, DESIGN TOKENS & PURE UTILITIES
// ============================================================================

/**
 * Centralized theme tokens mirroring the exact 1:1 dark-mode palette.
 */
const THEME = {
  bgCanvas: '#121212',
  surfaceTag: '#2E2E2E',
  textPrimary: '#FFFFFF',
  textSecondary: '#9A9A9A',
  wavePlayedTop: 'linear-gradient(to top, #2653F5 0%, #62B1FF 65%, #C4F6FF 100%)',
  wavePlayedBottom: 'linear-gradient(to bottom, #3B6ED9 0%, #1B2F6B 100%)',
  waveHoverTop: 'linear-gradient(to top, #3148FA 0%, #8FD4FF 100%)',
  waveUnplayedTop: '#BDBDBD',
  waveUnplayedBottom: '#6E6E6E',
  accentPrimary: '#62B1FF',
};

/**
 * Formats seconds into `MM:SS` or `H:MM:SS` (e.g., 1884 -> "31:24", 4326 -> "1:12:06").
 *
 * @param {number} totalSeconds - Time in seconds.
 * @returns {string} Formatted duration string.
 */
const formatDuration = (totalSeconds) => {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds || 0));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;

  const pad = (val) => String(val).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${minutes}:${pad(seconds)}`;
};

/**
 * Generates a deterministic high-energy DJ mixtape waveform profile
 * so the silhouette renders consistently across mounts without flicker.
 *
 * @param {number} barCount - Total number of vertical bars.
 * @param {number} seed - Seed for deterministic pseudo-random peaks.
 * @returns {number[]} Array of normalized bar heights (0.18 to 1.0).
 */
const generateWaveformBars = (barCount = 175, seed = 2026) => {
  let state = seed;
  const nextRand = () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };

  return Array.from({ length: barCount }, (_, idx) => {
    const progress = idx / barCount;
    // Slight realistic drops & high-energy breakbeat plateaus matching the reference
    const envelope =
      progress > 0.37 && progress < 0.43
        ? 0.72
        : progress > 0.5 && progress < 0.54
          ? 0.68
          : progress > 0.72 && progress < 0.76
            ? 0.75
            : 0.92;

    const base = 0.42 + nextRand() * 0.58;
    const microRipple = Math.sin(idx * 0.65) * 0.08;
    return Math.min(1, Math.max(0.24, base * envelope + microRipple));
  });
};

const DEFAULT_TRACK = {
  id: 'farhan-mix-2026',
  artist: 'FARHAN MIX 3TH',
  title: 'DJ BREAKBEAT 2026 GALAU TERBARU DUGEM VIRAL TIKTOK FULL BASS MIXTAPE KAPTEN MUDA #EXCLUSIVE',
  publishedAt: '8 months ago',
  genre: 'Disco',
  initialTime: 1884, // 31:24
  duration: 4326, // 1:12:06
};

// ============================================================================
// 2. ERROR BOUNDARY (Clean Error Handling)
// ============================================================================

class ComponentErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    // Graceful logging without interrupting the user interface
    console.error('TrackPlayerCard Error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 rounded-md bg-[#1C1C1C] border border-[#2E2E2E] text-[#9A9A9A] text-sm">
          Gagal memuat komponen pemutar audio. Silakan muat ulang halaman.
        </div>
      );
    }
    return this.props.children;
  }
}

// ============================================================================
// 3. ATOMS (Smallest Indivisible UI Building Blocks)
// ============================================================================

/**
 * Atom: LiquidSmokeCover
 * Animated cobalt-royal gradient canvas with shallow-water fluid liquid waves
 * and rising pastel smoke plumes. Reacts to playback state, hover/touch ripples,
 * and click pulses.
 */
const LiquidSmokeCover = ({
  isPlaying = false,
  smokeIntensity = 1,
  onPulseClick,
  ariaLabel = 'Animated liquid smoke artwork',
  className = '',
}) => {
  const canvasRef = useRef(null);
  const pointerRef = useRef({ x: 0.5, active: false });
  const activePulseRef = useRef(0);
  const isPlayingRef = useRef(isPlaying);

  // Sync playback state into a ref so the physics loop transitions smoothly without resetting
  useEffect(() => {
    isPlayingRef.current = isPlaying;
    if (isPlaying) {
      activePulseRef.current = Math.max(activePulseRef.current, 0.65);
    }
  }, [isPlaying]);

  /**
   * Procedural spectrum sampler producing smooth idle swells when paused
   * and energetic multi-band breakbeat motion when playing.
   */
  const sampleSpectrum = useCallback((numLobes, t) => {
    const bands = new Float32Array(numLobes);
    const active = isPlayingRef.current;
    let totalEnergy = 0;

    for (let i = 0; i < numLobes; i++) {
      const normX = i / (numLobes - 1);
      // Center-weighted envelope keeps liquid pillars naturally framed inside the square
      const centerBell = 0.65 + 0.35 * Math.sin(normX * Math.PI);

      let value;
      if (active) {
        const beat = Math.pow(0.5 + 0.5 * Math.sin(t * 5.2), 2) * 0.24;
        const waveA = Math.sin(t * 2.9 + i * 0.85) * 0.22;
        const waveB = Math.cos(t * 4.4 - i * 1.35) * 0.16;
        const shimmer = Math.sin(t * 7.1 + i * 2.1) * 0.08;
        value = (0.38 + beat + waveA + waveB + shimmer) * centerBell;
      } else {
        const breatheA = Math.sin(t * 1.15 + i * 0.72) * 0.14;
        const breatheB = Math.cos(t * 0.78 - i * 1.1) * 0.09;
        value = (0.26 + breatheA + breatheB) * centerBell;
      }

      const clamped = Math.max(0.05, Math.min(1.05, value));
      bands[i] = clamped;
      totalEnergy += clamped;
    }

    return {
      bands,
      energy: totalEnergy / numLobes,
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const NUM_LOBES = 11;
    const heights = new Float32Array(NUM_LOBES).fill(0.22);
    const velocities = new Float32Array(NUM_LOBES).fill(0);
    const backHeights = new Float32Array(NUM_LOBES).fill(0.28);

    // Pre-seed rising pastel smoke particles
    const smokeParticles = Array.from({ length: 24 }, (_, idx) => ({
      x: (idx + Math.random()) / 24,
      y: 0.25 + Math.random() * 0.65,
      vx: (Math.random() - 0.5) * 0.03,
      vy: -(0.08 + Math.random() * 0.12),
      life: Math.random(),
      radius: 16 + Math.random() * 22,
      hueMix: Math.random(),
    }));

    let width = 160;
    let height = 160;
    let animationId = 0;

    const handleResize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    handleResize();
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(canvas);

    /**
     * Draw a smooth liquid-pill / melted-equalizer fluid silhouette.
     * Uses cubic Bezier interpolation with rounded peaks & valleys (metaball-like feel).
     */
    const drawLiquidWave = (
      values,
      baseYRatio,
      amplitudeScale,
      blurPx,
      gradientStops,
      phaseOffset = 0,
      t = 0
    ) => {
      ctx.save();
      const scaledBlur = blurPx * Math.min(1, height / 210);
      if (scaledBlur > 0) {
        ctx.filter = `blur(${scaledBlur.toFixed(2)}px)`;
      }

      const stepX = width / (values.length - 1);
      const pts = [];

      for (let i = 0; i < values.length; i++) {
        // Gentle horizontal fluid sway so peaks drift like smoke/water
        const swayX = Math.sin(t * 1.4 + i * 0.9 + phaseOffset) * (width * 0.024);
        const x = i * stepX + (i === 0 || i === values.length - 1 ? 0 : swayX);
        const hVal = Math.max(0.02, Math.min(1.15, values[i]));
        const y = height * baseYRatio - hVal * height * amplitudeScale;
        pts.push({ x, y });
      }

      // Build smooth rounded fluid wave path
      ctx.beginPath();
      ctx.moveTo(-20, height + 24);
      ctx.lineTo(-20, pts[0].y);

      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        // Horizontal S-curve control points produce the iconic rounded liquid-column shoulders
        const cx1 = p0.x + (p1.x - p0.x) * 0.52;
        const cx2 = p0.x + (p1.x - p0.x) * 0.48;
        ctx.bezierCurveTo(cx1, p0.y, cx2, p1.y, p1.x, p1.y);
      }

      ctx.lineTo(width + 20, pts[pts.length - 1].y);
      ctx.lineTo(width + 20, height + 24);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, height * 0.18, 0, height);
      gradientStops.forEach(([stop, color]) => grad.addColorStop(stop, color));
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
    };

    let lastTime = performance.now();

    const render = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const t = now / 1000;

      // 1. Sample voice/demo/idle spectrum
      const { bands, energy } = sampleSpectrum(NUM_LOBES, t);

      // Decay click pulse smoothly
      if (activePulseRef.current > 0.001) {
        activePulseRef.current *= Math.pow(0.06, dt);
      } else {
        activePulseRef.current = 0;
      }

      const pointer = pointerRef.current;

      // 2. Shallow-water fluid spring physics + neighbor ripple propagation
      for (let i = 0; i < NUM_LOBES; i++) {
        const normX = i / (NUM_LOBES - 1);
        let target = bands[i];

        // Interactive touch/hover ripple on the fluid
        if (pointer && pointer.active) {
          const dist = Math.abs(normX - pointer.x);
          const ripple = Math.exp(-Math.pow(dist / 0.14, 2)) * 0.42;
          target = Math.min(1.08, target + ripple);
        }

        // Click confirmation radial wave boost
        if (activePulseRef.current > 0.01) {
          const wave = Math.sin(normX * Math.PI) * activePulseRef.current * 0.45;
          target = Math.min(1.12, target + wave);
        }

        // Spring acceleration toward audio target
        const stiffness = 62;
        const damping = 9.5;
        const force = (target - heights[i]) * stiffness;

        // Fluid coupling with left & right neighbors (makes waves flow like liquid)
        const left = i > 0 ? heights[i - 1] : heights[i];
        const right = i < NUM_LOBES - 1 ? heights[i + 1] : heights[i];
        const neighborForce = ((left + right) * 0.5 - heights[i]) * 18;

        velocities[i] += (force + neighborForce) * dt;
        velocities[i] *= Math.exp(-damping * dt);
        heights[i] += velocities[i] * dt;
        heights[i] = Math.max(0.02, Math.min(1.15, heights[i]));

        // Slower smoky trailing wave behind main wave
        backHeights[i] +=
          (heights[i] * 1.18 + 0.08 - backHeights[i]) * Math.min(1, dt * 4.2);
      }

      // 3. Base Cobalt-Royal Background Gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0.0, '#5E72FF'); // Soft lavender-periwinkle top lip glow
      bgGrad.addColorStop(0.11, '#3148FA'); // Electric royal blue transition
      bgGrad.addColorStop(0.42, '#1A2EE8'); // Deep saturated cobalt core
      bgGrad.addColorStop(0.78, '#2653F5'); // Luminous mid azure
      bgGrad.addColorStop(1.0, '#62B1FF'); // Glowing sky-blue base
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Subtle top radial sheen reacting gently to energy
      const topSheen = ctx.createRadialGradient(
        width * 0.28,
        -height * 0.15,
        8,
        width * 0.35,
        height * 0.1,
        width * 0.78
      );
      topSheen.addColorStop(0, `rgba(176, 194, 255, ${0.34 + energy * 0.22})`);
      topSheen.addColorStop(0.55, 'rgba(92, 118, 255, 0.08)');
      topSheen.addColorStop(1, 'rgba(26, 46, 232, 0)');
      ctx.fillStyle = topSheen;
      ctx.fillRect(0, 0, width, height);

      // 4. Rising Pastel Smoke Plumes (Audio-reactive mist drifting upward)
      if (smokeIntensity > 0.05) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const sizeScale = Math.min(1, width / 220);

        for (let i = 0; i < smokeParticles.length; i++) {
          const p = smokeParticles[i];
          const lobeIdx = Math.min(
            NUM_LOBES - 1,
            Math.max(0, Math.floor(p.x * NUM_LOBES))
          );
          const localAudio = heights[lobeIdx];

          // Smoke rises faster & blooms wider when energy hits that frequency band
          const speedBoost = 1 + localAudio * 3.8 * smokeIntensity;
          p.y += p.vy * speedBoost * dt;
          p.x += (p.vx + Math.sin(t * 1.6 + i) * 0.035) * dt;
          p.life += dt * (0.28 + localAudio * 0.65);

          // Respawn smoke particle from the fluid crest
          if (p.life >= 1 || p.y < 0.05) {
            p.x = (lobeIdx + Math.random()) / NUM_LOBES;
            p.y = 0.88 - localAudio * 0.28;
            p.life = 0;
            p.radius = 20 + Math.random() * 28 + localAudio * 22;
          }

          const fadeInOut = Math.sin(p.life * Math.PI);
          const opacity = fadeInOut * (0.14 + localAudio * 0.36) * smokeIntensity;

          if (opacity > 0.01) {
            const px = p.x * width;
            const py = p.y * height;
            const r = p.radius * sizeScale * (0.85 + p.life * 0.75);
            const smokeGrad = ctx.createRadialGradient(px, py, 0, px, py, r);
            if (p.hueMix > 0.45) {
              smokeGrad.addColorStop(0, `rgba(186, 245, 255, ${opacity})`);
              smokeGrad.addColorStop(0.5, `rgba(110, 188, 255, ${opacity * 0.55})`);
              smokeGrad.addColorStop(1, 'rgba(60, 118, 255, 0)');
            } else {
              smokeGrad.addColorStop(0, `rgba(220, 255, 255, ${opacity * 0.95})`);
              smokeGrad.addColorStop(0.45, `rgba(135, 212, 255, ${opacity * 0.48})`);
              smokeGrad.addColorStop(1, 'rgba(72, 130, 255, 0)');
            }
            ctx.fillStyle = smokeGrad;
            ctx.beginPath();
            ctx.arc(px, py, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // 5. Layer 1 — Soft Ethereal Misty Aura Wave (Wide Blur, Sky/Periwinkle Halo)
      drawLiquidWave(
        backHeights,
        0.92,
        0.64,
        15,
        [
          [0.0, 'rgba(130, 198, 255, 0.72)'],
          [0.5, 'rgba(155, 224, 255, 0.85)'],
          [1.0, 'rgba(202, 248, 255, 0.92)'],
        ],
        1.1,
        t
      );

      // 6. Layer 2 — Mid Translucent Pastel Sky-Cyan Liquid Wave
      drawLiquidWave(
        heights,
        0.95,
        0.58,
        7.5,
        [
          [0.0, 'rgba(154, 224, 255, 0.9)'],
          [0.42, 'rgba(196, 246, 255, 0.96)'],
          [1.0, 'rgba(232, 255, 255, 1.0)'],
        ],
        0.35,
        t
      );

      // 7. Layer 3 — Signature Foreground Luminous Icy-White Pastel Fluid Peaks
      const foregroundValues = new Float32Array(NUM_LOBES);
      for (let i = 0; i < NUM_LOBES; i++) {
        foregroundValues[i] = Math.max(0.03, heights[i] * 0.88 - 0.02);
      }
      drawLiquidWave(
        foregroundValues,
        0.985,
        0.52,
        3.2,
        [
          [0.0, 'rgba(216, 253, 255, 0.94)'],
          [0.45, 'rgba(232, 255, 255, 0.98)'],
          [1.0, 'rgba(244, 255, 255, 1.0)'],
        ],
        0,
        t
      );

      // 8. Soft bottom mist wash to seamlessly blend bottom border
      const bottomWash = ctx.createLinearGradient(0, height * 0.84, 0, height);
      bottomWash.addColorStop(0, 'rgba(225, 255, 255, 0)');
      bottomWash.addColorStop(1, 'rgba(234, 255, 255, 0.72)');
      ctx.fillStyle = bottomWash;
      ctx.fillRect(0, height * 0.84, width, height * 0.16);

      animationId = requestAnimationFrame(render);
    };

    animationId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationId);
      resizeObserver.disconnect();
    };
  }, [sampleSpectrum, smokeIntensity]);

  const updatePointer = (clientX) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const normX = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    pointerRef.current = { x: normX, active: true };
  };

  const handleInteractionClick = () => {
    activePulseRef.current = 1;
    if (onPulseClick) onPulseClick();
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={ariaLabel}
      onClick={handleInteractionClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleInteractionClick();
        }
      }}
      onMouseMove={(e) => updatePointer(e.clientX)}
      onMouseLeave={() => {
        pointerRef.current = { x: 0.5, active: false };
      }}
      onTouchMove={(e) => {
        if (e.touches[0]) updatePointer(e.touches[0].clientX);
      }}
      onTouchEnd={() => {
        pointerRef.current = { x: 0.5, active: false };
      }}
      className={`relative shrink-0 overflow-hidden rounded-[6px] bg-[#1A2EE8] select-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#62B1FF] ${className}`}
    >
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
};

/**
 * Atom: PlayButton
 * High-contrast circular white play/pause button matching the exact SoundCloud dark-mode control.
 */
const PlayButton = ({ isPlaying, onToggle }) => (
  <button
    type="button"
    onClick={onToggle}
    aria-label={isPlaying ? 'Pause track' : 'Play track'}
    className="w-[46px] h-[46px] shrink-0 rounded-full bg-white hover:bg-[#F2F2F2] active:scale-95 transition-transform duration-150 flex items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#62B1FF]"
  >
    {isPlaying ? (
      <svg
        viewBox="0 0 24 24"
        className="w-[20px] h-[20px] text-[#111111]"
        fill="currentColor"
      >
        <rect x="6" y="4.5" width="4.2" height="15" rx="0.8" />
        <rect x="13.8" y="4.5" width="4.2" height="15" rx="0.8" />
      </svg>
    ) : (
      <svg
        viewBox="0 0 24 24"
        className="w-[22px] h-[22px] text-[#111111] translate-x-[1.5px]"
        fill="currentColor"
      >
        <path d="M6.5 4.8a1 1 0 0 1 1.52-.85l11.2 7.2a1 1 0 0 1 0 1.7l-11.2 7.2a1 1 0 0 1-1.52-.85V4.8z" />
      </svg>
    )}
  </button>
);

/**
 * Atom: TagBadge
 * Pill-shaped genre hashtag badge (e.g., "# Disco").
 */
const TagBadge = ({ label, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="inline-flex items-center gap-[3px] px-3 py-[5px] rounded-full bg-[#2E2E2E] hover:bg-[#3A3A3A] text-[#EAEAEA] text-[13px] font-semibold leading-none transition-colors cursor-pointer"
  >
    <span className="text-[#CCCCCC] font-normal">#</span>
    <span>{label}</span>
  </button>
);

/**
 * Atom: TimeBadge
 * Compact dark timestamp overlay positioned flush along the waveform axis.
 */
const TimeBadge = ({ timeText, variant = 'muted', className = '' }) => (
  <span
    className={`px-[5px] py-[2px] bg-[#0B0B0B]/95 text-[11px] leading-none font-medium tracking-tight select-none pointer-events-none ${
      variant === 'active' ? 'text-[#62B1FF] font-semibold' : 'text-[#9A9A9A]'
    } ${className}`}
  >
    {timeText}
  </span>
);

// ============================================================================
// 4. MOLECULES (Composed Functional Groups of Atoms)
// ============================================================================

/**
 * Molecule: TrackHeader
 * Combines PlayButton, Artist & Track Title typography, relative publish time, and genre TagBadge.
 */
const TrackHeader = ({
  artist,
  title,
  publishedAt,
  genre,
  isPlaying,
  onTogglePlay,
  onTagClick,
}) => (
  <div className="flex items-start justify-between gap-4">
    {/* Left block: Play button + Artist & Title */}
    <div className="flex items-start gap-3.5 min-w-0">
      <PlayButton isPlaying={isPlaying} onToggle={onTogglePlay} />

      <div className="min-w-0 pt-[1px]">
        <p className="text-[#9A9A9A] text-[14px] font-semibold leading-[1.25] tracking-[0.01em] truncate">
          {artist}
        </p>
        <h2 className="mt-[3px] text-white text-[17px] sm:text-[18px] font-extrabold leading-[1.3] tracking-[-0.01em] uppercase line-clamp-2">
          {title}
        </h2>
      </div>
    </div>

    {/* Right block: Relative date + Genre pill */}
    <div className="flex flex-col items-end shrink-0 gap-2 pt-[1px]">
      <span className="text-[#9A9A9A] text-[13px] font-medium leading-none whitespace-nowrap">
        {publishedAt}
      </span>
      <TagBadge label={genre} onClick={onTagClick} />
    </div>
  </div>
);

/**
 * Molecule: WaveformTimeline
 * Clean interactive SoundCloud-style dual-reflection waveform with scrub-to-seek
 * and timestamp badges.
 */
const WaveformTimeline = ({ bars, currentTime, duration, onSeek }) => {
  const containerRef = useRef(null);
  const [hoverRatio, setHoverRatio] = useState(null);

  const progressRatio = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;

  const calculateRatioFromEvent = useCallback((event) => {
    if (!containerRef.current) return 0;
    const rect = containerRef.current.getBoundingClientRect();
    const raw = (event.clientX - rect.left) / rect.width;
    return Math.min(1, Math.max(0, raw));
  }, []);

  const handleMouseMove = (event) => {
    setHoverRatio(calculateRatioFromEvent(event));
  };

  const handleMouseLeave = () => {
    setHoverRatio(null);
  };

  const handleClick = (event) => {
    const ratio = calculateRatioFromEvent(event);
    onSeek(ratio * duration);
  };

  return (
    <div className="relative w-full select-none mt-5">
      {/* Interactive Scrub Surface */}
      <div
        ref={containerRef}
        role="slider"
        tabIndex={0}
        aria-label="Audio progress waveform"
        aria-valuemin={0}
        aria-valuemax={duration}
        aria-valuenow={Math.floor(currentTime)}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={handleClick}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') onSeek(Math.min(duration, currentTime + 15));
          if (e.key === 'ArrowLeft') onSeek(Math.max(0, currentTime - 15));
        }}
        className="relative w-full cursor-pointer group focus:outline-none"
      >
        {/* Upper Waveform Bars */}
        <div className="flex items-end w-full h-[46px] gap-[1.5px]">
          {bars.map((height, idx) => {
            const barPosition = (idx + 0.5) / bars.length;
            const isPlayed = barPosition <= progressRatio;
            const isHoverAhead =
              hoverRatio !== null && barPosition > progressRatio && barPosition <= hoverRatio;

            let barBackground = THEME.waveUnplayedTop;
            if (isPlayed) {
              barBackground = THEME.wavePlayedTop;
            } else if (isHoverAhead) {
              barBackground = THEME.waveHoverTop;
            }

            return (
              <span
                key={`top-${idx}`}
                style={{
                  height: `${Math.round(height * 100)}%`,
                  background: barBackground,
                }}
                className="flex-1 min-w-[1px] transition-all duration-75"
              />
            );
          })}
        </div>

        {/* Hairline Horizontal Divider */}
        <div className="w-full h-[1.5px] bg-[#121212]" />

        {/* Lower Reflected Waveform Bars */}
        <div className="flex items-start w-full h-[18px] gap-[1.5px]">
          {bars.map((height, idx) => {
            const barPosition = (idx + 0.5) / bars.length;
            const isPlayed = barPosition <= progressRatio;

            return (
              <span
                key={`btm-${idx}`}
                style={{
                  height: `${Math.round(height * 100)}%`,
                  background: isPlayed
                    ? THEME.wavePlayedBottom
                    : THEME.waveUnplayedBottom,
                }}
                className="flex-1 min-w-[1px] transition-all duration-75"
              />
            );
          })}
        </div>

        {/* Hairline Horizontal Divider */}
        <div className="w-full h-[1.5px] bg-[#121212]" />

        {/* Lower Reflected Waveform Bars */}
        <div className="flex items-start w-full h-[18px] gap-[1.5px]">
          {bars.map((height, idx) => {
            const barPosition = (idx + 0.5) / bars.length;
            const isPlayed = barPosition <= progressRatio;

            return (
              <span
                key={`btm-${idx}`}
                style={{
                  height: `${Math.round(height * 100)}%`,
                  backgroundColor: isPlayed
                    ? THEME.wavePlayedBottom
                    : THEME.waveUnplayedBottom,
                }}
                className="flex-1 min-w-[1px] transition-colors duration-75"
              />
            );
          })}
        </div>

        {/* Left Current Time Badge ("31:24") */}
        <TimeBadge
          timeText={formatDuration(
            hoverRatio !== null ? hoverRatio * duration : currentTime
          )}
          variant="active"
          className="absolute left-0 top-[31px] z-10"
        />

        {/* Right Total Duration Badge ("1:12:06") */}
        <TimeBadge
          timeText={formatDuration(duration)}
          variant="muted"
          className="absolute right-0 top-[31px] z-10"
        />
      </div>
    </div>
  );
};

// ============================================================================
// 5. ORGANISM (Complete Track Player Card)
// ============================================================================

/**
 * Organism: SoundCloudTrackCard
 * Composes LiquidSmokeCover, TrackHeader, and WaveformTimeline into a lean,
 * self-contained dark-mode track player card.
 */
const SoundCloudTrackCard = ({
  artist = DEFAULT_TRACK.artist,
  title = DEFAULT_TRACK.title,
  publishedAt = DEFAULT_TRACK.publishedAt,
  genre = DEFAULT_TRACK.genre,
  duration = DEFAULT_TRACK.duration,
  initialTime = DEFAULT_TRACK.initialTime,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(initialTime);

  // Memoize deterministic waveform profile
  const waveformBars = useMemo(() => generateWaveformBars(175, 2026), []);

  // Simulate smooth real-time playback when active
  useEffect(() => {
    if (!isPlaying) return undefined;

    const timer = setInterval(() => {
      setCurrentTime((prev) => {
        if (prev + 1 >= duration) {
          setIsPlaying(false);
          return duration;
        }
        return prev + 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isPlaying, duration]);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => !prev);
  }, []);

  const handleSeek = useCallback(
    (targetSeconds) => {
      const clamped = Math.min(duration, Math.max(0, targetSeconds));
      setCurrentTime(clamped);
    },
    [duration]
  );

  return (
    <article className="w-full max-w-[940px] bg-[#121212] text-white flex flex-col sm:flex-row items-start sm:items-center gap-6 sm:gap-7">
      {/* Left Column: Animated Cobalt-Royal Liquid Smoke Canvas */}
      <LiquidSmokeCover
        isPlaying={isPlaying}
        smokeIntensity={1}
        onPulseClick={handleTogglePlay}
        ariaLabel={`${artist} - ${title} animated artwork`}
        className="w-full h-[180px] sm:w-[162px] sm:h-[162px]"
      />

      {/* Right Column: Header + Clean Waveform */}
      <div className="flex-1 min-w-0 w-full flex flex-col justify-between">
        <TrackHeader
          artist={artist}
          title={title}
          publishedAt={publishedAt}
          genre={genre}
          isPlaying={isPlaying}
          onTogglePlay={handleTogglePlay}
          onTagClick={() => {}}
        />

        <WaveformTimeline
          bars={waveformBars}
          currentTime={currentTime}
          duration={duration}
          onSeek={handleSeek}
        />
      </div>
    </article>
  );
};

// ============================================================================
// 6. ROOT APP SHOWCASE
// ============================================================================

export default function App() {
  return (
    <main className="min-h-screen w-full bg-[#121212] flex items-center justify-center p-6 sm:p-10 font-sans antialiased">
      <ComponentErrorBoundary>
        <SoundCloudTrackCard
          artist={DEFAULT_TRACK.artist}
          title={DEFAULT_TRACK.title}
          publishedAt={DEFAULT_TRACK.publishedAt}
          genre={DEFAULT_TRACK.genre}
          initialTime={DEFAULT_TRACK.initialTime}
          duration={DEFAULT_TRACK.duration}
        />
      </ComponentErrorBoundary>
    </main>
  );
}