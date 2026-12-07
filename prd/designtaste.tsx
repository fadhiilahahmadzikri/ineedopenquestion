import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from 'react';
import {
  Mic,
  MicOff,
  Waves,
  Sparkles,
  Check,
  X,
  Volume2,
  SlidersHorizontal,
} from 'lucide-react';

/* ============================================================================
 * 1. DESIGN TOKENS & CONSTANTS
 * Extracted 1:1 from the Pinterest reference palette & typography
 * ============================================================================ */
const TOKENS = {
  colors: {
    canvasStage: '#F4F4F6',
    screenBg: '#141518',
    surfaceCard: '#202127',
    pillBg: '#191A1E',
    accentLink: '#5D7CFF',
    // Exact Fluid Card Palette (Top Lavender-Blue -> Deep Cobalt -> Sky -> Pastel Ice Cyan)
    fluidTopRim: '#7D8EFF',
    fluidCobaltDeep: '#1B2FE8',
    fluidRoyalMid: '#2644F8',
    fluidAzureGlow: '#5294FF',
    fluidPastelSky: '#91D4FF',
    fluidPastelIce: '#D4FCFF',
    fluidWhiteMist: '#ECFFFF',
  },
  timeline: [
    {
      id: 'sub',
      label: 'Subscription date',
      value: '28 Oct 2024 • 13:37',
      underlined: false,
      dimmed: false,
    },
    {
      id: 'accrual',
      label: 'Accrual',
      value: '28 Oct 2024,00:00',
      underlined: true,
      dimmed: false,
    },
    {
      id: 'profit',
      label: 'Profit distribution',
      value: '4 Nov 2024 • 13:37',
      underlined: false,
      dimmed: true,
    },
  ],
};

/* ============================================================================
 * 2. CUSTOM HOOK: useVoiceSpectrum
 * Real-time Web Audio API FFT capture + Natural Voice Simulator + Idle Flow
 * Produces smoothed fluid column values (0..1) and overall vocal energy (0..1)
 * ============================================================================ */
function useVoiceSpectrum(mode, sensitivity = 1.25) {
  const [micError, setMicError] = useState(null);
  const [micActive, setMicActive] = useState(false);

  // Refs for 60fps animation loop without triggering React re-renders
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const streamRef = useRef(null);
  const freqDataRef = useRef(null);
  const liveLevelRef = useRef(0);
  const modeRef = useRef(mode);
  const sensitivityRef = useRef(sensitivity);

  // Sync latest mode & sensitivity into refs
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    sensitivityRef.current = sensitivity;
  }, [sensitivity]);

  // Clean up microphone stream & audio context
  const stopMicrophone = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    freqDataRef.current = null;
    setMicActive(false);
  }, []);

  // Initialize real microphone capture when mode === 'mic'
  useEffect(() => {
    let cancelled = false;

    async function startMicrophone() {
      setMicError(null);
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('Browser tidak mendukung akses mikrofon.');
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const AudioContextClass =
          window.AudioContext || window.webkitAudioContext;
        const audioCtx = new AudioContextClass();
        if (audioCtx.state === 'suspended') {
          await audioCtx.resume();
        }

        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256; // 128 frequency bins — ideal for vocal spectrum
        analyser.smoothingTimeConstant = 0.82; // Liquid smoothing

        const source = audioCtx.createMediaStreamSource(stream);
        source.connect(analyser);

        streamRef.current = stream;
        audioCtxRef.current = audioCtx;
        analyserRef.current = analyser;
        freqDataRef.current = new Uint8Array(analyser.frequencyBinCount);
        setMicActive(true);
      } catch (err) {
        if (!cancelled) {
          setMicActive(false);
          setMicError(
            err?.name === 'NotAllowedError'
              ? 'Izin mikrofon ditolak. Gunakan mode Voice Demo untuk simulasi suara.'
              : 'Mikrofon tidak tersedia di pratinjau ini. Coba mode Voice Demo.'
          );
        }
      }
    }

    if (mode === 'mic') {
      startMicrophone();
    } else {
      stopMicrophone();
      setMicError(null);
    }

    return () => {
      cancelled = true;
      stopMicrophone();
    };
  }, [mode, stopMicrophone]);

  /**
   * Sample N spectrum bands at timestamp t (in seconds).
   * Returns { bands: Float32Array(numBands), energy: number }
   */
  const sampleSpectrum = useCallback((numBands, t) => {
    const bands = new Float32Array(numBands);
    const currentMode = modeRef.current;
    const gain = sensitivityRef.current;

    // 1) LIVE MICROPHONE MODE
    if (
      currentMode === 'mic' &&
      analyserRef.current &&
      freqDataRef.current
    ) {
      analyserRef.current.getByteFrequencyData(freqDataRef.current);
      const raw = freqDataRef.current;

      // Map human vocal range (bins 2 to 48 ~ 150Hz–4.5kHz) across numBands
      const startBin = 2;
      const endBin = 46;
      const span = endBin - startBin;
      let totalEnergy = 0;

      for (let i = 0; i < numBands; i++) {
        // Slight logarithmic bias toward vocal fundamentals
        const r0 = Math.pow(i / numBands, 1.15);
        const r1 = Math.pow((i + 1) / numBands, 1.15);
        const b0 = Math.floor(startBin + r0 * span);
        const b1 = Math.max(b0 + 1, Math.floor(startBin + r1 * span));

        let sum = 0;
        let count = 0;
        for (let b = b0; b < b1 && b < raw.length; b++) {
          sum += raw[b];
          count++;
        }
        const normalized = count > 0 ? sum / count / 255 : 0;
        // Apply non-linear soft boost so quiet whispers still create dreamy liquid lift
        const shaped = Math.min(1, Math.pow(normalized * gain, 0.85));
        bands[i] = shaped;
        totalEnergy += shaped;
      }

      const avgEnergy = totalEnergy / numBands;
      liveLevelRef.current = avgEnergy;
      return { bands, energy: avgEnergy };
    }

    // 2) VOICE DEMO SIMULATOR (Organic speech-cadence syllables & pauses)
    if (currentMode === 'demo') {
      // Simulate natural speaking phrases with breaths & pauses
      const phraseEnvelope = Math.max(
        0,
        Math.sin(t * 1.15) * 0.55 +
          Math.sin(t * 2.7 + 0.8) * 0.35 +
          Math.sin(t * 5.3) * 0.22 +
          0.18
      );
      const syllablePulse =
        0.45 + 0.55 * Math.pow(Math.max(0, Math.sin(t * 7.2 + Math.sin(t * 2.1))), 1.4);
      const speakingIntensity = Math.min(1, phraseEnvelope * syllablePulse * gain * 0.88);

      let totalEnergy = 0;
      for (let i = 0; i < numBands; i++) {
        const x = i / (numBands - 1);
        // Sculpted vocal formants: peaks move smoothly across the card
        const formant1 = Math.exp(-Math.pow((x - (0.3 + 0.14 * Math.sin(t * 1.8))) / 0.22, 2));
        const formant2 = Math.exp(-Math.pow((x - (0.72 + 0.16 * Math.cos(t * 2.3))) / 0.2, 2));
        const organicWave =
          0.5 +
          0.5 * Math.sin(i * 1.45 - t * 3.6 + Math.sin(t * 1.3 + i * 0.7));

        const val = Math.min(
          1,
          speakingIntensity * (0.28 + 0.52 * formant1 + 0.48 * formant2 + 0.32 * organicWave)
        );
        bands[i] = val;
        totalEnergy += val;
      }

      const avgEnergy = totalEnergy / numBands;
      liveLevelRef.current = avgEnergy;
      return { bands, energy: avgEnergy };
    }

    // 3) AMBIENT IDLE MODE (Gentle 1:1 breathing silhouette matching the Pinterest reference)
    // Reference peaks silhouette: higher peaks around index 2, 5, 7, 9
    const referenceSilhouette = [0.22, 0.08, 0.34, 0.12, 0.06, 0.31, 0.16, 0.52, 0.28, 0.26, 0.18];
    let totalEnergy = 0;
    for (let i = 0; i < numBands; i++) {
      const base = referenceSilhouette[i % referenceSilhouette.length];
      const drift =
        Math.sin(t * 1.15 + i * 0.85) * 0.065 +
        Math.cos(t * 0.75 - i * 0.55) * 0.04;
      const val = Math.max(0.04, Math.min(1, base + drift));
      bands[i] = val;
      totalEnergy += val;
    }

    const avgEnergy = totalEnergy / numBands;
    liveLevelRef.current = avgEnergy;
    return { bands, energy: avgEnergy };
  }, []);

  return {
    micActive,
    micError,
    sampleSpectrum,
    liveLevelRef,
  };
}

/* ============================================================================
 * 3. ATOMS
 * Smallest indivisible UI building blocks
 * ============================================================================ */

/** Atom: Subtle horizontal dashed divider at the top of the screen */
function DashedDivider() {
  return (
    <div
      className="w-full border-t border-dashed border-white/[0.11]"
      aria-hidden="true"
    />
  );
}

/** Atom: Tiny vertical timeline hairline connecting date pills */
function TimelineConnector({ dimmed = false }) {
  return (
    <div className="flex justify-end pr-[78px] my-[3px]" aria-hidden="true">
      <div
        className={`w-[1px] h-[10px] rounded-full transition-colors ${
          dimmed ? 'bg-white/[0.08]' : 'bg-white/[0.18]'
        }`}
      />
    </div>
  );
}

/** Atom: Dark rounded pill badge for timestamps */
function DatePill({ children, dimmed = false }) {
  return (
    <div
      className={`inline-flex items-center justify-center rounded-full px-[16px] py-[9px] text-[13.5px] font-medium tracking-[-0.015em] tabular-nums transition-all duration-300 ${
        dimmed
          ? 'text-[#62646D] bg-[#18191D]/60 border border-white/[0.05]'
          : 'text-[#ECEEF3] bg-[#1A1B20]/90 border border-white/[0.11] shadow-[inset_0_-1px_0_rgba(255,255,255,0.06)]'
      }`}
    >
      {children}
    </div>
  );
}

/** Atom: Signature oval pill-shaped checkbox matching the Pinterest screenshot */
function PillCheckbox({ checked, onChange, ariaLabel }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={() => onChange(!checked)}
      className={`relative shrink-0 w-[44px] h-[28px] rounded-full flex items-center justify-center transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#627FFF] ${
        checked
          ? 'bg-[#3A3D49] border border-white/[0.12] shadow-[inset_0_1px_1px_rgba(255,255,255,0.14)]'
          : 'bg-[#262831] border border-white/[0.14] hover:border-white/25'
      }`}
    >
      <Check
        className={`w-[14px] h-[14px] stroke-[2.6] transition-all duration-200 ${
          checked
            ? 'text-white opacity-100 scale-100'
            : 'text-white/20 opacity-0 scale-75'
        }`}
      />
    </button>
  );
}

/** Atom: Crisp thin-medium right arrow matching the Stake card */
function ArrowIcon({ className = '' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M4 12H20M20 12L14 6M20 12L14 18"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Atom: FluidVoiceCanvas
 * Multi-layered GPU-accelerated HTML5 Canvas creating the exact Pinterest
 * cobalt-to-pastel-cyan smoky liquid wave that reacts fluidly to voice spectrum!
 */
function FluidVoiceCanvas({
  sampleSpectrum,
  smokeIntensity = 0.85,
  pointerRef,
  activePulseRef,
}) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const NUM_LOBES = 11;
    // Physics state for viscous liquid columns (spring + neighbor fluid coupling)
    const heights = new Float32Array(NUM_LOBES).fill(0.18);
    const velocities = new Float32Array(NUM_LOBES).fill(0);
    // Secondary slower layer for deeper pastel azure liquid/mist behind foreground
    const backHeights = new Float32Array(NUM_LOBES).fill(0.28);

    // Floating pastel smoke wisps spawned when user speaks
    const smokeParticles = Array.from({ length: 22 }, (_, idx) => ({
      x: (idx + 0.5) / 22,
      y: 0.75 + Math.random() * 0.25,
      vx: (Math.random() - 0.5) * 0.04,
      vy: -(0.08 + Math.random() * 0.14),
      radius: 18 + Math.random() * 28,
      alpha: Math.random() * 0.35,
      life: Math.random(),
      hueMix: Math.random(),
    }));

    let width = 320;
    let height = 148;
    let animationId = null;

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
     * Draw a smooth liquid-pill / melted-equalizer fluid silhouette
     * Uses cubic Bezier interpolation with rounded peaks & valleys (metaball-like feel)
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
      if (blurPx > 0) {
        ctx.filter = `blur(${blurPx}px)`;
      }

      const stepX = width / (values.length - 1);
      const pts = [];

      for (let i = 0; i < values.length; i++) {
        // Gentle horizontal fluid sway so peaks drift like smoke/water
        const swayX = Math.sin(t * 1.4 + i * 0.9 + phaseOffset) * 4.5;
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
        // Horizontal S-curve control points produce the iconic rounded liquid-column shoulders!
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

        // Stake confirmation radial wave boost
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
        backHeights[i] += (heights[i] * 1.18 + 0.08 - backHeights[i]) * Math.min(1, dt * 4.2);
      }

      // 3. Base Cobalt-Royal Background Gradient (exact 1:1 color match)
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0.0, '#5E72FF'); // Soft lavender-periwinkle top lip glow
      bgGrad.addColorStop(0.11, '#3148FA'); // Electric royal blue transition
      bgGrad.addColorStop(0.42, '#1A2EE8'); // Deep saturated cobalt core
      bgGrad.addColorStop(0.78, '#2653F5'); // Luminous mid azure
      bgGrad.addColorStop(1.0, '#62B1FF'); // Glowing sky-blue base
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Subtle top radial sheen reacting gently to vocal volume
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

      // 4. Rising Pastel Smoke Plumes (Voice-reactive mist drifting upward)
      if (smokeIntensity > 0.05) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (let i = 0; i < smokeParticles.length; i++) {
          const p = smokeParticles[i];
          const lobeIdx = Math.min(
            NUM_LOBES - 1,
            Math.max(0, Math.floor(p.x * NUM_LOBES))
          );
          const localAudio = heights[lobeIdx];

          // Smoke rises faster & blooms wider when voice hits that frequency band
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
          const opacity =
            fadeInOut *
            (0.14 + localAudio * 0.36) *
            smokeIntensity;

          if (opacity > 0.01) {
            const px = p.x * width;
            const py = p.y * height;
            const r = p.radius * (0.85 + p.life * 0.75);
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

      // 7. Layer 3 — Signature Foreground Luminous Icy-White Pastel Fluid Peaks (1:1 Pinterest glow)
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
  }, [sampleSpectrum, smokeIntensity, pointerRef, activePulseRef]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full block pointer-events-none"
      aria-hidden="true"
    />
  );
}

/* ============================================================================
 * 4. MOLECULES
 * Combinations of atoms forming functional UI pieces
 * ============================================================================ */

/** Molecule: Single row of the staking timeline */
function TimelineRow({ label, value, underlined, dimmed }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span
        className={`text-[14.5px] font-normal tracking-[-0.01em] transition-colors ${
          dimmed ? 'text-[#6A6C75]' : 'text-[#E3E5EB]'
        } ${
          underlined
            ? 'border-b border-dashed border-white/30 pb-[2px] leading-tight'
            : ''
        }`}
      >
        {label}
      </span>
      <DatePill dimmed={dimmed}>{value}</DatePill>
    </div>
  );
}

/** Molecule: Risk consent checkbox + interactive underlined link */
function AgreementRow({ agreed, onToggleAgreed, onOpenAgreement }) {
  return (
    <div className="flex items-center gap-3 px-[18px] pt-[16px] pb-[15px]">
      <PillCheckbox
        checked={agreed}
        onChange={onToggleAgreed}
        ariaLabel="I understand the risks and read the agreement"
      />
      <p className="text-[12.8px] leading-[1.35] text-[#ECEEF2] tracking-[-0.01em] select-none">
        I understand the risks and read{' '}
        <button
          type="button"
          onClick={onOpenAgreement}
          className="text-[#5C7BFF] hover:text-[#8099FF] font-medium border-b border-dashed border-[#5C7BFF]/75 pb-[0.5px] transition-colors focus:outline-none"
        >
          the agreement
        </button>
      </p>
    </div>
  );
}

/**
 * Molecule: FluidStakeButton
 * The iconic glowing cobalt-to-pastel-cyan fluid action card.
 * Responds to voice spectrum, pointer touch/hover ripples, and stake clicks.
 */
function FluidStakeButton({
  agreed,
  staked,
  onStake,
  sampleSpectrum,
  smokeIntensity,
}) {
  const pointerRef = useRef({ active: false, x: 0.5 });
  const activePulseRef = useRef(0);

  const updatePointer = (clientX, target) => {
    const rect = target.getBoundingClientRect();
    const normX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    pointerRef.current = { active: true, x: normX };
  };

  const handleClick = () => {
    activePulseRef.current = 1;
    onStake();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      onMouseMove={(e) => updatePointer(e.clientX, e.currentTarget)}
      onMouseLeave={() => {
        pointerRef.current.active = false;
      }}
      onTouchStart={(e) => {
        if (e.touches[0]) {
          updatePointer(e.touches[0].clientX, e.currentTarget);
        }
      }}
      onTouchMove={(e) => {
        if (e.touches[0]) {
          updatePointer(e.touches[0].clientX, e.currentTarget);
        }
      }}
      onTouchEnd={() => {
        pointerRef.current.active = false;
      }}
      aria-label="Stake 27 330 TON for 7 days"
      className={`group relative w-full h-[144px] rounded-[26px] overflow-hidden text-left transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#84C5FF] active:scale-[0.988] ${
        agreed ? 'opacity-100 cursor-pointer' : 'opacity-60 cursor-not-allowed'
      }`}
      style={{
        boxShadow:
          'inset 0 1.5px 2px rgba(198, 212, 255, 0.65), 0 8px 28px -6px rgba(42, 82, 255, 0.42)',
      }}
    >
      {/* Real-time Fluid & Smoke Voice Spectrum Canvas */}
      <FluidVoiceCanvas
        sampleSpectrum={sampleSpectrum}
        smokeIntensity={smokeIntensity}
        pointerRef={pointerRef}
        activePulseRef={activePulseRef}
      />

      {/* Crisp Glass Rim Highlight Overlay */}
      <div
        className="pointer-events-none absolute inset-0 rounded-[26px] border border-white/[0.18]"
        aria-hidden="true"
      />

      {/* Foreground Typography & Arrow (1:1 Placement) */}
      <div className="relative z-10 flex items-start justify-between px-[20px] pt-[18px]">
        <div className="flex flex-col">
          <span
            className="text-[24px] font-semibold tracking-[-0.025em] leading-[1.15] text-white"
            style={{ textShadow: '0 2px 12px rgba(16, 30, 140, 0.35)' }}
          >
            {staked ? 'Staked ✓' : 'Stake'}
          </span>
          <span
            className="mt-[4px] text-[14.5px] font-normal tracking-[-0.01em] text-white/95 tabular-nums"
            style={{ textShadow: '0 1px 8px rgba(16, 30, 140, 0.35)' }}
          >
            27 330 TON for 7 days
          </span>
        </div>

        <span className="mt-[4px] text-white transition-transform duration-300 group-hover:translate-x-1">
          <ArrowIcon className="w-[24px] h-[24px]" />
        </span>
      </div>
    </button>
  );
}

/**
 * Molecule: VoiceControlDock
 * Unobtrusive external studio controller outside the phone frame so the
 * mobile UI itself stays 100% pure 1:1 while letting you talk into the mic!
 */
function VoiceControlDock({
  mode,
  setMode,
  micActive,
  micError,
  sensitivity,
  setSensitivity,
  smokeIntensity,
  setSmokeIntensity,
  liveLevelRef,
}) {
  const [showTuning, setShowTuning] = useState(false);
  const meterBarRef = useRef(null);

  // Smooth live level meter outside React state re-renders
  useEffect(() => {
    let raf;
    const tick = () => {
      if (meterBarRef.current) {
        const pct = Math.min(100, Math.round(liveLevelRef.current * 140));
        meterBarRef.current.style.width = `${pct}%`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [liveLevelRef]);

  const modes = [
    {
      id: 'mic',
      label: micActive ? 'Mic Aktif' : 'Voice Mic',
      icon: mode === 'mic' && !micActive ? MicOff : Mic,
    },
    {
      id: 'demo',
      label: 'Voice Demo',
      icon: Waves,
    },
    {
      id: 'idle',
      label: 'Ambient',
      icon: Sparkles,
    },
  ];

  return (
    <div className="w-full max-w-[390px] flex flex-col gap-2.5">
      {/* Mode Switcher Pill Bar */}
      <div className="flex items-center justify-between gap-1.5 p-1.5 rounded-2xl bg-white/90 backdrop-blur-md border border-black/[0.07] shadow-[0_8px_24px_-8px_rgba(15,23,42,0.12)]">
        <div className="flex items-center gap-1 flex-1">
          {modes.map((item) => {
            const Icon = item.icon;
            const isSelected = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setMode(item.id)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-[12.5px] font-medium transition-all duration-200 ${
                  isSelected
                    ? 'bg-[#17181C] text-white shadow-sm'
                    : 'text-[#545764] hover:text-[#17181C] hover:bg-black/[0.04]'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 ${
                    item.id === 'mic' && micActive
                      ? 'text-[#6FE7FF] animate-pulse'
                      : ''
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowTuning((prev) => !prev)}
          aria-label="Atur sensitivitas fluid & asap"
          className={`p-2 rounded-xl transition-colors ${
            showTuning
              ? 'bg-[#2644F8] text-white'
              : 'text-[#545764] hover:bg-black/[0.05] hover:text-[#17181C]'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>
      </div>

      {/* Live Audio Energy Bar + Mic Feedback */}
      <div className="px-3.5 py-2 rounded-xl bg-white/75 border border-black/[0.06] flex items-center gap-2.5">
        <Volume2 className="w-3.5 h-3.5 text-[#3B55FF] shrink-0" />
        <div className="flex-1 h-1.5 rounded-full bg-[#E6E9F2] overflow-hidden">
          <div
            ref={meterBarRef}
            className="h-full rounded-full transition-[width] duration-75"
            style={{
              width: '12%',
              background:
                'linear-gradient(90deg, #273EF6 0%, #68B5FF 65%, #B8F6FF 100%)',
            }}
          />
        </div>
        <span className="text-[11px] font-medium text-[#646877] shrink-0">
          {mode === 'mic'
            ? micActive
              ? 'Bicara sekarang'
              : 'Menghubungkan...'
            : mode === 'demo'
            ? 'Simulasi Suara'
            : 'Aliran Tenang'}
        </span>
      </div>

      {/* Optional Mic Permission Notice */}
      {micError && (
        <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-900 text-[12px] flex items-center justify-between gap-2">
          <span>{micError}</span>
          <button
            type="button"
            onClick={() => setMode('demo')}
            className="shrink-0 px-2.5 py-1 rounded-lg bg-amber-900 text-white text-[11px] font-medium hover:bg-amber-800"
          >
            Demo
          </button>
        </div>
      )}

      {/* Expandable Fluid & Smoke Fine-Tuning Panel */}
      {showTuning && (
        <div className="p-3.5 rounded-2xl bg-white/90 border border-black/[0.07] shadow-sm space-y-3">
          <div className="space-y-1">
            <div className="flex justify-between text-[12px] text-[#4A4D5A]">
              <span>Sensitivitas Suara</span>
              <span className="font-semibold tabular-nums">
                {Math.round(sensitivity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min="0.5"
              max="2.2"
              step="0.05"
              value={sensitivity}
              onChange={(e) => setSensitivity(parseFloat(e.target.value))}
              className="w-full accent-[#273EF6] cursor-pointer"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[12px] text-[#4A4D5A]">
              <span>Kabut Asap Pastel (Smoke Mist)</span>
              <span className="font-semibold tabular-nums">
                {Math.round(smokeIntensity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="1.4"
              step="0.05"
              value={smokeIntensity}
              onChange={(e) => setSmokeIntensity(parseFloat(e.target.value))}
              className="w-full accent-[#273EF6] cursor-pointer"
            />
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 5. ORGANISMS
 * Distinct sections composed of molecules & atoms
 * ============================================================================ */

/** Organism: Vertical staking timeline schedule */
function TimelineSchedule({ items }) {
  return (
    <section className="w-full pt-[26px] pb-[20px]" aria-label="Staking schedule">
      {items.map((item, idx) => (
        <React.Fragment key={item.id}>
          <TimelineRow
            label={item.label}
            value={item.value}
            underlined={item.underlined}
            dimmed={item.dimmed}
          />
          {idx < items.length - 1 && (
            <TimelineConnector dimmed={idx === items.length - 2} />
          )}
        </React.Fragment>
      ))}
    </section>
  );
}

/** Organism: Dark elevated drawer holding the agreement row & fluid Stake card */
function StakeActionCard({
  agreed,
  onToggleAgreed,
  onOpenAgreement,
  staked,
  onStake,
  sampleSpectrum,
  smokeIntensity,
}) {
  return (
    <section
      className="w-full rounded-[28px] overflow-hidden border border-white/[0.08] shadow-[0_18px_40px_-14px_rgba(0,0,0,0.75)]"
      style={{
        background:
          'linear-gradient(180deg, #25262D 0%, #1C1D22 38%, #18191E 100%)',
      }}
      aria-label="Stake confirmation"
    >
      <AgreementRow
        agreed={agreed}
        onToggleAgreed={onToggleAgreed}
        onOpenAgreement={onOpenAgreement}
      />

      <FluidStakeButton
        agreed={agreed}
        staked={staked}
        onStake={onStake}
        sampleSpectrum={sampleSpectrum}
        smokeIntensity={smokeIntensity}
      />
    </section>
  );
}

/** Organism: In-phone Agreement Sheet (replaces alert() cleanly) */
function AgreementModal({ open, onClose, onAccept }) {
  if (!open) return null;

  return (
    <div
      className="absolute inset-0 z-30 flex items-end justify-center bg-black/65 backdrop-blur-sm p-3 animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-label="Staking Agreement"
    >
      <div className="w-full rounded-[26px] bg-[#1E1F26] border border-white/10 p-5 text-white shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-[15px] font-semibold tracking-tight">
            Staking Agreement
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/10 hover:bg-white/15 text-white/80"
            aria-label="Close agreement"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-[12.5px] leading-relaxed text-white/70 mb-4">
          By staking <span className="text-white font-medium">27 330 TON</span>{' '}
          for 7 days, your funds are locked from{' '}
          <span className="text-white/90">28 Oct 2024</span> until profit
          distribution on <span className="text-white/90">4 Nov 2024</span>.
          Rewards accrue automatically according to validator yield.
        </p>
        <button
          type="button"
          onClick={onAccept}
          className="w-full py-2.5 rounded-2xl text-[13.5px] font-semibold text-white transition-transform active:scale-[0.98]"
          style={{
            background:
              'linear-gradient(135deg, #4B62FF 0%, #1F34EA 60%, #52A4FF 100%)',
          }}
        >
          Accept &amp; Continue
        </button>
      </div>
    </div>
  );
}

/* ============================================================================
 * 6. TEMPLATE
 * Mobile Hardware Bezel & Viewport Layout matching the Pinterest screenshot
 * ============================================================================ */

function MobileFrameTemplate({ children, overlay }) {
  return (
    <div className="relative w-full max-w-[390px] mx-auto select-none">
      {/* Outer metallic iPhone-style bezel */}
      <div
        className="relative rounded-[52px] p-[9px] shadow-[0_32px_70px_-20px_rgba(12,14,24,0.42),0_4px_14px_rgba(0,0,0,0.18)]"
        style={{
          background:
            'linear-gradient(145deg, #3A3B40 0%, #16171A 24%, #0B0C0E 78%, #2E2F34 100%)',
        }}
      >
        {/* Inner black glass bezel */}
        <div className="relative rounded-[44px] bg-[#08090B] p-[5px] overflow-hidden">
          {/* Actual Screen Surface */}
          <div
            className="relative rounded-[40px] px-[20px] pt-[46px] pb-[14px] overflow-hidden"
            style={{
              background:
                'linear-gradient(180deg, #17181B 0%, #141518 55%, #111215 100%)',
            }}
          >
            {children}

            {/* iOS Home Indicator */}
            <div className="flex justify-center pt-[22px] pb-[2px]">
              <div
                className="w-[128px] h-[4.5px] rounded-full bg-white/85"
                aria-hidden="true"
              />
            </div>

            {/* Optional Modal Overlay inside phone screen */}
            {overlay}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 7. PAGE / APP (Default Export)
 * Composes the entire Atomic showcase with Voice Spectrum Reactivity
 * ============================================================================ */

export default function App() {
  const [agreed, setAgreed] = useState(true);
  const [staked, setStaked] = useState(false);
  const [agreementOpen, setAgreementOpen] = useState(false);

  // Voice reactivity states: 'demo' starts active so fluid voice waves dance immediately,
  // and user can switch to 'mic' with 1 click to speak into their microphone!
  const [voiceMode, setVoiceMode] = useState('demo');
  const [sensitivity, setSensitivity] = useState(1.25);
  const [smokeIntensity, setSmokeIntensity] = useState(0.95);

  const { micActive, micError, sampleSpectrum, liveLevelRef } =
    useVoiceSpectrum(voiceMode, sensitivity);

  const timelineItems = useMemo(() => TOKENS.timeline, []);

  const handleStake = useCallback(() => {
    if (!agreed) return;
    setStaked((prev) => !prev);
  }, [agreed]);

  return (
    <main
      className="min-h-screen w-full flex flex-col items-center justify-center px-4 py-8 gap-6 font-sans antialiased"
      style={{ backgroundColor: TOKENS.colors.canvasStage }}
    >
      {/* 1:1 Mobile UI Frame */}
      <MobileFrameTemplate
        overlay={
          <AgreementModal
            open={agreementOpen}
            onClose={() => setAgreementOpen(false)}
            onAccept={() => {
              setAgreed(true);
              setAgreementOpen(false);
            }}
          />
        }
      >
        <DashedDivider />

        <TimelineSchedule items={timelineItems} />

        <StakeActionCard
          agreed={agreed}
          onToggleAgreed={setAgreed}
          onOpenAgreement={() => setAgreementOpen(true)}
          staked={staked}
          onStake={handleStake}
          sampleSpectrum={sampleSpectrum}
          smokeIntensity={smokeIntensity}
        />
      </MobileFrameTemplate>

      {/* External Studio Controls for Real Microphone / Demo / Fluid Smoke Tuning */}
      <VoiceControlDock
        mode={voiceMode}
        setMode={setVoiceMode}
        micActive={micActive}
        micError={micError}
        sensitivity={sensitivity}
        setSensitivity={setSensitivity}
        smokeIntensity={smokeIntensity}
        setSmokeIntensity={setSmokeIntensity}
        liveLevelRef={liveLevelRef}
      />
    </main>
  );
}