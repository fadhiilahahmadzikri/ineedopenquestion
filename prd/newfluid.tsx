'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Mic,
  MicOff,
  Sparkles,
  SlidersHorizontal,
  Volume2,
  X,
  Flame,
  Wind,
  Smartphone,
  Maximize2,
} from 'lucide-react';

/* ============================================================================
 * 1. WEBGL SHADERS (GLSL ES 1.00 — Kompatibel WebGL1 & WebGL2, Zero-Lag GPU)
 * - Background HITAM murni (#000000) siap pasang di dark landing page
 * - Warna biru (Indigo -> Electric Cobalt -> Royal -> Azure -> Ice Cyan -> White)
 *   adalah manifestasi volumetrik langsung dari fluida & asap itu sendiri
 * - Lengkungan U-Mangkok yang dalam (deep concave arc) & Kubah dalam
 * - Integrasi velocity satu arah ke atas (tidak pernah mundur ke bawah)
 * ============================================================================ */

const VERTEX_SHADER_SOURCE = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER_SOURCE = `
  #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
  #else
    precision mediump float;
  #endif

  uniform vec2 u_resolution;
  uniform float u_flowOffset;
  uniform float u_wispOffset;
  uniform float u_velocity;
  uniform float u_energy;
  uniform float u_smokeIntensity;
  uniform float u_smokeModel;   // 0.0 = Asap Lembut, 1.0 = Asap Bakar (Velocity)
  uniform float u_curveMode;    // 0.0 = Kubah (Deep Dome), 1.0 = Mangkok (Deep U-Bowl)
  uniform sampler2D u_waveTex;

  /* Precision-safe 2D hash bebas artefak banding di mobile/desktop GPU */
  float hash21(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  /* Smooth 2D value noise dengan period wrap 256 agar stabil walau jalan lama */
  float vnoise(vec2 p) {
    vec2 i = mod(floor(p), 256.0);
    vec2 i1 = mod(i + 1.0, 256.0);
    vec2 f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);

    float a = hash21(vec2(i.x,  i.y));
    float b = hash21(vec2(i1.x, i.y));
    float c = hash21(vec2(i.x,  i1.y));
    float d = hash21(vec2(i1.x, i1.y));

    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  /* 3-octave rotated fBM — organik & sangat ringan di GPU */
  const mat2 FBM_ROT = mat2(0.80, -0.60, 0.60, 0.80);
  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.52;
    for (int i = 0; i < 3; i++) {
      v += amp * vnoise(p);
      p = FBM_ROT * p * 2.02 + vec2(1.7, 9.2);
      amp *= 0.48;
    }
    return v;
  }

  /* Ambil data gelombang halus (r: height, g: thermalWake, b: upwardSurge) */
  vec4 sampleWave(float x) {
    return texture2D(u_waveTex, vec2(clamp(x, 0.008, 0.992), 0.5));
  }

  /* Palet Volumetrik Blue-Flame & Vapor di atas background HITAM murni (#000000).
   * Biru cobalt/royal/azure bukan lagi background, melainkan pancaran asap &
   * lapisan energi fluid yang melebur sempurna ke hitam pekat di tepi terluar. */
  vec3 evalBlueFlamePalette(float density, float coolShift) {
    float d = clamp(density, 0.0, 1.0);
    float t = clamp(d - coolShift * 0.16, 0.0, 1.0);

    vec3 cBlack  = vec3(0.000, 0.000, 0.000); // #000000 Pure Black Background
    vec3 cIndigo = vec3(0.035, 0.080, 0.390); // Deep Midnight Indigo Mist
    vec3 cCobalt = vec3(0.095, 0.215, 0.935); // #1837EF Electric Cobalt Flame
    vec3 cRoyal  = vec3(0.205, 0.465, 1.000); // #3477FF Luminous Royal Azure
    vec3 cSky    = vec3(0.490, 0.820, 1.000); // #7DD1FF Pastel Ice Sky
    vec3 cIce    = vec3(0.810, 0.968, 1.000); // #CFF7FF Soft Cyan Vapor
    vec3 cCore   = vec3(0.965, 1.000, 1.000); // #F6FFFF White-Cyan Core

    vec3 col = mix(cBlack,  cIndigo, smoothstep(0.00, 0.15, d));
    col      = mix(col,     cCobalt, smoothstep(0.09, 0.32, t));
    col      = mix(col,     cRoyal,  smoothstep(0.26, 0.54, t));
    col      = mix(col,     cSky,    smoothstep(0.48, 0.75, t));
    col      = mix(col,     cIce,    smoothstep(0.70, 0.90, t));
    col      = mix(col,     cCore,   smoothstep(0.86, 1.00, t));

    /* Pastikan area terluar benar-benar menyatu ke #000000 hitam tanpa sisa abu/biru */
    col *= smoothstep(0.006, 0.085, d);
    return col;
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    float aspect = u_resolution.x / max(u_resolution.y, 1.0);
    /* Clamp aspect agar di layout Mobile portrait tetap tampil beberapa aliran asap vertikal */
    float xScale = clamp(aspect, 0.84, 1.65);
    vec2 p = vec2((uv.x - 0.5) * xScale + 0.5, uv.y);

    /* ------------------------------------------------------------------------
     * A. KURVA MELENGKUNG DALAM (DEEP U-BOWL & DOME) MENYATU KE TEPI BAWAH
     * Dasar fluida ditarik penuh hingga menyentuh uv.y = 0.0 tanpa ruang kosong
     * ------------------------------------------------------------------------ */
    float dx = (uv.x - 0.5) * 2.0; // -1 di kiri, 0 di tengah, +1 di kanan
    float r = min(abs(dx), 1.0);

    /* Deep U-Bowl: dasar tengah menempel dekat tepi bawah (~0.055), sisi kiri/kanan naik mulus ke ~0.34 */
    float ellipBowl = 1.0 - sqrt(max(0.0001, 1.0 - r * r * 0.94));
    float bowlCurve = 0.055 + ellipBowl * 0.36;

    /* Deep Dome: tepi menempel bawah, puncak tengah melengkung ke ~0.29 */
    float ellipDome = sqrt(max(0.0001, 1.0 - r * r * 0.92));
    float domeCurve = 0.05 + ellipDome * 0.24;

    float curveBaseY = mix(domeCurve, bowlCurve, u_curveMode);

    /* Sampling spektrum dengan sway halus berbasis monotonic flow */
    float sway = sin(u_flowOffset * 1.15 + uv.x * 6.28318) * 0.007;
    vec4 wMain = sampleWave(uv.x + sway);
    vec4 wWide = sampleWave(uv.x - sway * 0.65);

    float waveH    = mix(wMain.r, wWide.r, 0.30);
    float wakeH    = mix(wMain.g, wWide.g, 0.35);
    float surgeVal = wMain.b;

    /* Permukaan kurva emitter fluida yang bernapas halus mengikuti kontur suara */
    float surfaceY = curveBaseY + waveH * 0.085;

    /* ------------------------------------------------------------------------
     * B. MEDAN VELOCITY SATU ARAH KE ATAS (STRICT MONOTONIC UPDRAFT)
     * ------------------------------------------------------------------------ */
    vec2 baseCoord = vec2(p.x * 1.95, p.y * 1.08 - u_flowOffset * 0.72);
    float baseField = fbm(baseCoord);

    float liftFactor = smoothstep(0.0, 0.78, max(0.0, uv.y - surfaceY + 0.06));
    float curlX = (baseField - 0.5) * (0.28 + liftFactor * 0.78);

    /* Model 0: Asap Lembut (Silky Atmospheric Vapor) */
    vec2 softCoord = vec2(
      p.x * 1.68 + curlX * 0.62,
      p.y * 0.96 - u_flowOffset * 0.98
    );
    float softNoise = fbm(softCoord);

    /* Model 1: Asap Bakar / Velocity (Vertical Sinuous Flame-Smoke Columns) */
    float stretchY = 1.0 / (1.0 + clamp(u_velocity * 0.26, 0.0, 0.58));
    vec2 burnCoord = vec2(
      p.x * 3.85 + curlX * 0.92 + (softNoise - 0.5) * 0.42,
      p.y * (0.94 * stretchY) - u_wispOffset * 1.56
    );
    float burnNoise = fbm(burnCoord);

    /* ------------------------------------------------------------------------
     * C. KEPADATAN VOLUMETRIK PENUH HINGGA TEPI BAWAH & MELEBUR KE HITAM ATAS
     * ------------------------------------------------------------------------ */
    float crestWarp = mix(
      (softNoise - 0.5) * 0.065,
      (burnNoise - 0.48) * 0.05 + (softNoise - 0.5) * 0.035,
      u_smokeModel
    ) * (0.45 + 0.55 * min(1.3, u_smokeIntensity));

    float dy = (uv.y - surfaceY) + crestWarp;
    float above = max(0.0, dy);
    float below = max(0.0, -dy);

    /* 1) Dasar Fluida Penuh Sampai Tepi Bawah (uv.y = 0) — Tidak ada ruang hitam kosong di bawah */
    float baseFill = 1.0 - smoothstep(-0.025, 0.085 + waveH * 0.095, dy);
    float crestGlow = exp(-above / (0.075 + waveH * 0.095)) * smoothstep(-0.05, 0.03, dy);
    /* Kedalaman halus di dalam massa cairan bawah agar tetap bercahaya mewah sampai sudut bawah */
    float internalDepth = mix(0.84, 1.0, exp(-below * 2.4)) + (softNoise - 0.5) * 0.05;
    float liquidBase = max(baseFill * internalDepth, crestGlow * (0.94 + waveH * 0.12));

    /* 2) Tubuh Biru Cobalt-Royal yang Mengalir Naik dari Lengkungan Fluida */
    float bodyReach = (0.22 + wakeH * 0.30 + u_energy * 0.14) * (0.58 + 0.42 * min(1.4, u_smokeIntensity));
    float bodyField = mix(softNoise, burnNoise * 0.62 + softNoise * 0.38, u_smokeModel);
    float blueBody = exp(-above / max(bodyReach, 0.05)) * (0.38 + bodyField * 0.58) * (0.64 + wakeH * 0.42);

    /* 3) Lidah & Kabut Asap Vertikal Membumbung ke Atas */
    float smokeDensity = 0.0;
    float smokeGlow = 0.0;

    if (u_smokeIntensity > 0.01) {
      /* --- Model 0: Asap Lembut (Wide Ethereal Blue-Cyan Mist) --- */
      float softReach = (0.36 + wakeH * 0.44 + u_energy * 0.20) * u_smokeIntensity;
      float softEnv = exp(-above / max(softReach, 0.06));
      float softCloud = smoothstep(0.16, 0.84, softNoise * 0.70 + baseField * 0.30);
      float softPlume = softEnv * softCloud * (0.62 + wakeH * 0.44);

      /* --- Model 1: Asap Bakar / Velocity (Tall Rising Vertical Ribbons) --- */
      float velBoost = clamp(u_velocity * 0.24 + surgeVal * 0.30, 0.0, 0.72);
      float burnReach = (0.46 + wakeH * 0.54 + velBoost) * u_smokeIntensity;
      float burnField = burnNoise * 0.68 + softNoise * 0.32;

      float burnTaper = 1.0 - smoothstep(
        burnReach * (0.12 + burnField * 0.34),
        burnReach * (0.66 + burnField * 0.84),
        above
      );
      float verticalStreams = smoothstep(0.26, 0.80, burnField);
      float brightTendrils = smoothstep(0.46, 0.88, burnNoise) * exp(-above / max(burnReach * 0.64, 0.06));
      float burnPlume = burnTaper * (verticalStreams * 0.72 + brightTendrils * 0.58) * (0.64 + wakeH * 0.48 + surgeVal * 0.34);

      float activeSmoke = mix(softPlume, burnPlume, u_smokeModel);
      smokeDensity = clamp(activeSmoke * min(1.38, u_smokeIntensity), 0.0, 1.0);
      smokeGlow = mix(softNoise, burnNoise, u_smokeModel);
    }

    /* Transisi mulus ke atas + disipasi ujung asap organik ke hitam #000000 (bebas garis batas datar) */
    float riseMask = smoothstep(-0.04, 0.05, dy);
    float topFade = smoothstep(0.96, 0.52, uv.y - (softNoise - 0.5) * 0.14);

    float upperPlume = riseMask * (blueBody * 0.52 + smokeDensity * mix(0.62, 0.82, u_smokeModel)) * topFade;
    float totalDensity = clamp(max(liquidBase, upperPlume) + upperPlume * 0.18 * (1.0 - baseFill), 0.0, 1.0);

    /* Pendinginan warna halus saat naik ke atas agar ujung asap kaya warna biru elektrik */
    float coolShift = smoothstep(0.03, 0.56, above);
    vec3 color = evalBlueFlamePalette(totalDensity, coolShift);

    /* Tambahan highlight cyan-biru lembut pada serat asap paling terang */
    vec3 wispHighlight = mix(
      vec3(0.16, 0.44, 1.00), // Luminous electric blue
      vec3(0.76, 0.96, 1.00), // Soft icy cyan
      smoothstep(0.32, 0.88, smokeGlow) * (1.0 - coolShift * 0.55)
    );
    color += wispHighlight * smokeDensity * riseMask * topFade * mix(0.18, 0.28, u_smokeModel);

    gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
  }
`;

/* ============================================================================
 * 2. CUSTOM HOOK: useVoiceSpectrum
 * Mengelola Web Audio API FFT (mode 'mic') & gelombang harmonik alami ('ambient')
 * Tanpa memicu re-render React selama animasi 60fps
 * ============================================================================ */
function useVoiceSpectrum(mode, sensitivity = 1.25) {
  const [micError, setMicError] = useState(null);
  const [micActive, setMicActive] = useState(false);

  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const streamRef = useRef(null);
  const freqDataRef = useRef(null);
  const sampleRateRef = useRef(48000);
  const smoothedCentroidRef = useRef(0.5);
  const rawSpecRef = useRef(new Float32Array(15));
  const liveLevelRef = useRef(0);
  const modeRef = useRef(mode);
  const sensitivityRef = useRef(sensitivity);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    sensitivityRef.current = sensitivity;
  }, [sensitivity]);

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

  useEffect(() => {
    let cancelled = false;

    async function startMicrophone() {
      setMicError(null);
      try {
        if (
          typeof navigator === 'undefined' ||
          !navigator.mediaDevices ||
          !navigator.mediaDevices.getUserMedia
        ) {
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
        analyser.fftSize = 1024; // 512 bins (~46Hz/bin) — presisi tinggi untuk kontur vokal 85Hz–3.2kHz
        analyser.smoothingTimeConstant = 0.78;

        const source = audioCtx.createMediaStreamSource(stream);
        source.connect(analyser);

        streamRef.current = stream;
        audioCtxRef.current = audioCtx;
        analyserRef.current = analyser;
        sampleRateRef.current = audioCtx.sampleRate || 48000;
        freqDataRef.current = new Uint8Array(analyser.frequencyBinCount);
        setMicActive(true);
      } catch (err) {
        if (!cancelled) {
          setMicActive(false);
          setMicError(
            err?.name === 'NotAllowedError'
              ? 'Izin mikrofon ditolak.'
              : 'Mikrofon tidak tersedia di perangkat ini.'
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

  const sampleSpectrum = useCallback((numBands, t) => {
    const bands = new Float32Array(numBands);
    const currentMode = modeRef.current;
    const gain = sensitivityRef.current;

    // 1) MODE VOICE MIC (Real-time FFT Logaritmik + Kontur Tonasi Suara)
    if (currentMode === 'mic' && analyserRef.current && freqDataRef.current) {
      analyserRef.current.getByteFrequencyData(freqDataRef.current);
      const raw = freqDataRef.current;
      const fftSize = analyserRef.current.fftSize;
      const sampleRate = sampleRateRef.current;

      // A. Ekstrak 15 pita frekuensi logaritmik khusus rentang vokal (85 Hz – 3200 Hz)
      //    + kompensasi EQ agar nada menengah & tinggi seimbang (tidak menumpuk di kiri)
      const specCount = rawSpecRef.current.length;
      const spec = rawSpecRef.current;
      const minFreq = 85;
      const maxFreq = 3200;
      const freqRatio = maxFreq / minFreq;

      let weightedFreqSum = 0;
      let weightTotal = 0;
      let peakEnergy = 0;
      let specEnergySum = 0;

      for (let k = 0; k < specCount; k++) {
        const f0 = minFreq * Math.pow(freqRatio, k / specCount);
        const f1 = minFreq * Math.pow(freqRatio, (k + 1) / specCount);
        const b0 = Math.max(1, Math.floor((f0 * fftSize) / sampleRate));
        const b1 = Math.min(
          raw.length - 1,
          Math.max(b0 + 1, Math.ceil((f1 * fftSize) / sampleRate))
        );

        let sum = 0;
        let count = 0;
        for (let b = b0; b < b1; b++) {
          sum += raw[b];
          count++;
        }

        const avgNorm = count > 0 ? sum / count / 255 : 0;
        // Kompensasi roll-off alami suara manusia (-6dB/oktaf) agar frekuensi tinggi tetap hidup
        const eqTilt = 0.78 + 1.45 * Math.pow(k / (specCount - 1), 0.9);
        const val = Math.min(1, avgNorm * eqTilt);

        spec[k] = val;
        specEnergySum += val;
        if (val > peakEnergy) peakEnergy = val;

        // Hitung centroid tonasi (bobot pangkat 1.8 menyorot nada dominan/intonasi suara)
        const w = Math.pow(val, 1.8);
        weightedFreqSum += (k / (specCount - 1)) * w;
        weightTotal += w;
      }

      const rawEnergy = specEnergySum / specCount;
      const vocalEnergy = Math.min(
        1,
        Math.pow((rawEnergy * 0.65 + peakEnergy * 0.45) * gain, 0.85)
      );

      // B. Lacak kontur tonasi (0 = nada rendah/berat, 0.5 = normal, 1 = nada tinggi/naik)
      if (weightTotal > 0.008 && rawEnergy > 0.03) {
        const targetCentroid = Math.max(
          0,
          Math.min(1, weightedFreqSum / weightTotal)
        );
        smoothedCentroidRef.current +=
          (targetCentroid - smoothedCentroidRef.current) * 0.24;
      } else {
        // Kembali pelan ke tengah saat jeda bicara
        smoothedCentroidRef.current += (0.5 - smoothedCentroidRef.current) * 0.04;
      }
      const tonalPos = smoothedCentroidRef.current;

      // C. Distribusikan secara seimbang ke seluruh lebar layar (kiri, tengah, kanan)
      //    mengikuti spektrum harmonik + puncak kontur tonasi yang meluncur halus
      const pitchCenter = 0.16 + tonalPos * 0.68; // Puncak utama bergeser sesuai tinggi-rendah nada
      const harmonicCounter = 0.84 - tonalPos * 0.52; // Harmonik penyeimbang agar tidak jomplang
      let totalEnergy = 0;

      for (let i = 0; i < numBands; i++) {
        const x = i / (numBands - 1);

        // 1. Spektrum simetris-organik (tengah = fundamental hangat, kiri & kanan = harmonik hidup)
        const distFromCenter = Math.abs(x - 0.5) * 2; // 0 di tengah, 1 di tepi kiri/kanan
        const sideShift = x < 0.5 ? 0 : 1; // Sedikit beda fasa kiri vs kanan agar tetap natural
        const mappedBand = Math.min(
          specCount - 1,
          Math.floor(distFromCenter * (specCount - 2)) + sideShift
        );
        const neighborBand = Math.min(specCount - 1, mappedBand + 1);
        const bandEnergy = spec[mappedBand] * 0.65 + spec[neighborBand] * 0.35;

        // 2. Kurva kontur tonasi (meluncur halus mengikuti intonasi suara)
        const dMain = (x - pitchCenter) / 0.27;
        const tonalCrest = Math.exp(-dMain * dMain);

        const dHarm = (x - harmonicCounter) / 0.32;
        const harmonicLift = Math.exp(-dHarm * dHarm);

        // 3. Riak intonasi dinamis (nada tinggi = riak lebih cepat, nada rendah = alunan lebih lebar)
        const rippleFreq = 4.2 + tonalPos * 5.2;
        const rippleSpeed = 2.6 + tonalPos * 3.8;
        const tonalRipple =
          0.5 + 0.5 * Math.sin(x * rippleFreq - t * rippleSpeed);

        // Gabungkan seluruh komponen secara seimbang di seluruh lebar layar
        const combined =
          bandEnergy * gain * 0.54 +
          vocalEnergy *
            (tonalCrest * 0.44 + harmonicLift * 0.22 + tonalRipple * 0.16);

        // Lantai ambient mikro agar fluid tetap bernapas lembut saat hening
        const idleBreath = 0.045 + 0.025 * Math.sin(t * 1.1 + i * 0.72);
        const shaped = Math.min(
          1,
          Math.max(idleBreath, Math.pow(Math.max(0, combined), 0.84))
        );
        bands[i] = shaped;
        totalEnergy += shaped;
      }

      const avgEnergy = totalEnergy / numBands;
      liveLevelRef.current = avgEnergy;
      return { bands, energy: avgEnergy };
    }

    // 2) MODE AMBIENT (Siluet bernapas organik yang mengalir seperti asap hidup)
    const referenceSilhouette = [
      0.22, 0.16, 0.30, 0.24, 0.15, 0.34, 0.26, 0.44, 0.30, 0.22, 0.36, 0.28,
      0.20, 0.26, 0.18,
    ];
    let totalEnergy = 0;

    for (let i = 0; i < numBands; i++) {
      const base = referenceSilhouette[i % referenceSilhouette.length];
      const swell =
        Math.sin(t * 1.15 + i * 0.82) * 0.085 +
        Math.cos(t * 0.68 - i * 0.58) * 0.06 +
        Math.sin(t * 1.85 + i * 1.35) * 0.035;
      // Sensitivitas juga ikut memengaruhi skala gerak lembut di mode ambient
      const val = Math.max(
        0.05,
        Math.min(1, (base + swell) * (0.75 + gain * 0.22))
      );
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
 * 3. CORE COMPONENT: WebGLFluidSmokeCanvas
 * Komponen murni WebGL Fullscreen Fluid + Dual Smoke + Dome/Bowl Curve
 * Optimasi Vercel/Production:
 * - DPR dibatasi maks 1.5 (tajam & tetap 60fps)
 * - Auto-pause saat tab browser tidak aktif
 * - Zero GC allocation di dalam render loop
 * - Velocity satu arah ke atas (strict monotonic flow integration)
 * ============================================================================ */
export function WebGLFluidSmokeCanvas({
  sampleSpectrum,
  smokeIntensity = 1.05,
  smokeModel = 'soft',
  curveMode = 'dome',
}) {
  const canvasRef = useRef(null);
  const pointerRef = useRef({ active: false, x: 0.5 });
  const smokeIntensityRef = useRef(smokeIntensity);
  const smokeModelRef = useRef(smokeModel === 'burn' ? 1 : 0);
  const curveModeRef = useRef(curveMode === 'bowl' ? 1 : 0);
  const sampleSpectrumRef = useRef(sampleSpectrum);
  const [webglFallback, setWebglFallback] = useState(false);

  useEffect(() => {
    smokeIntensityRef.current = smokeIntensity;
  }, [smokeIntensity]);

  useEffect(() => {
    smokeModelRef.current = smokeModel === 'burn' ? 1 : 0;
  }, [smokeModel]);

  useEffect(() => {
    curveModeRef.current = curveMode === 'bowl' ? 1 : 0;
  }, [curveMode]);

  useEffect(() => {
    sampleSpectrumRef.current = sampleSpectrum;
  }, [sampleSpectrum]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let gl = null;
    try {
      gl =
        canvas.getContext('webgl', {
          alpha: false,
          antialias: false,
          depth: false,
          stencil: false,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: false,
        }) ||
        canvas.getContext('experimental-webgl', {
          alpha: false,
          antialias: false,
          depth: false,
          stencil: false,
        });
    } catch {
      gl = null;
    }

    if (!gl) {
      setWebglFallback(true);
      return;
    }

    const compileShader = (type, source) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error('WebGL Shader Error:', gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vertexShader = compileShader(gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
    const fragmentShader = compileShader(
      gl.FRAGMENT_SHADER,
      FRAGMENT_SHADER_SOURCE
    );

    if (!vertexShader || !fragmentShader) {
      setWebglFallback(true);
      return;
    }

    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('WebGL Program Link Error:', gl.getProgramInfoLog(program));
      setWebglFallback(true);
      return;
    }

    gl.useProgram(program);

    // Fullscreen Quad (2 triangles)
    const positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const positionLoc = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(positionLoc);
    gl.vertexAttribPointer(positionLoc, 2, gl.FLOAT, false, 0, 0);

    // Uniform locations
    const uResolutionLoc = gl.getUniformLocation(program, 'u_resolution');
    const uFlowOffsetLoc = gl.getUniformLocation(program, 'u_flowOffset');
    const uWispOffsetLoc = gl.getUniformLocation(program, 'u_wispOffset');
    const uVelocityLoc = gl.getUniformLocation(program, 'u_velocity');
    const uEnergyLoc = gl.getUniformLocation(program, 'u_energy');
    const uSmokeLoc = gl.getUniformLocation(program, 'u_smokeIntensity');
    const uSmokeModelLoc = gl.getUniformLocation(program, 'u_smokeModel');
    const uCurveModeLoc = gl.getUniformLocation(program, 'u_curveMode');
    const uWaveTexLoc = gl.getUniformLocation(program, 'u_waveTex');

    // 64x1 RGBA Data Texture untuk kurva gelombang halus
    const TEX_WIDTH = 64;
    const waveTexData = new Uint8Array(TEX_WIDTH * 4);
    const waveTexture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, waveTexture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      TEX_WIDTH,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      waveTexData
    );
    gl.uniform1i(uWaveTexLoc, 0);

    // Fisika gelombang critically-damped (tidak memantul turun) + thermal wake
    const NUM_LOBES = 15;
    const heights = new Float32Array(NUM_LOBES).fill(0.18);
    const velocities = new Float32Array(NUM_LOBES).fill(0);
    const thermalWake = new Float32Array(NUM_LOBES).fill(0.24);
    const upwardSurge = new Float32Array(NUM_LOBES).fill(0);

    // State integrasi velocity satu arah (SELALU NAIK, tidak pernah negatif!)
    let smoothEnergy = 0.2;
    let currentVelocity = 0.38;
    let flowOffset = 0;
    let wispOffset = 0;

    // Transisi halus antar mode asap & bentuk kurva
    let smoothSmokeModel = smokeModelRef.current;
    let smoothCurveMode = curveModeRef.current;

    let viewportW = 1;
    let viewportH = 1;
    const handleResize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      viewportW = Math.max(1, Math.round(rect.width * dpr));
      viewportH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== viewportW || canvas.height !== viewportH) {
        canvas.width = viewportW;
        canvas.height = viewportH;
        gl.viewport(0, 0, viewportW, viewportH);
      }
    };

    handleResize();
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(canvas);

    let isPaused = typeof document !== 'undefined' ? document.hidden : false;
    const handleVisibilityChange = () => {
      isPaused = document.hidden;
      if (!isPaused) {
        lastTime = performance.now();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const handleContextLost = (e) => {
      e.preventDefault();
      isPaused = true;
    };
    canvas.addEventListener('webglcontextlost', handleContextLost, false);

    let animId = null;
    let lastTime = performance.now();
    let elapsed = 0;

    const render = (now) => {
      animId = requestAnimationFrame(render);
      if (isPaused) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      // 1. Ambil spektrum audio / ambient
      const { bands, energy } = sampleSpectrumRef.current(NUM_LOBES, elapsed);
      smoothEnergy += (energy - smoothEnergy) * Math.min(1, dt * 6.5);

      // 2. Morph halus antar Model Asap & Mode Kubah/Mangkok
      smoothSmokeModel +=
        (smokeModelRef.current - smoothSmokeModel) * Math.min(1, dt * 5.2);
      smoothCurveMode +=
        (curveModeRef.current - smoothCurveMode) * Math.min(1, dt * 4.6);

      // 3. Simulasi fisika fluida critically-damped (naik responsif, mereda mulus)
      const pointer = pointerRef.current;
      let frameUpwardImpulse = 0;

      for (let i = 0; i < NUM_LOBES; i++) {
        const normX = i / (NUM_LOBES - 1);
        let target = bands[i];

        if (pointer.active) {
          const dist = Math.abs(normX - pointer.x);
          const ripple = Math.exp(-Math.pow(dist / 0.14, 2)) * 0.42;
          target = Math.min(1.08, target + ripple);
        }

        // Critically-damped spring: mencegah osilasi memantul ke bawah-atas
        const stiffness = 46;
        const damping = 13.8;
        const force = (target - heights[i]) * stiffness;

        const left = i > 0 ? heights[i - 1] : heights[i];
        const right = i < NUM_LOBES - 1 ? heights[i + 1] : heights[i];
        const neighborForce = ((left + right) * 0.5 - heights[i]) * 26;

        velocities[i] += (force + neighborForce) * dt;
        velocities[i] *= Math.exp(-damping * dt);
        heights[i] += velocities[i] * dt;
        heights[i] = Math.max(0.02, Math.min(1.15, heights[i]));

        // Hanya tangkap dorongan naik positif (upward thermal impulse)
        const posVel = Math.max(0, velocities[i]);
        frameUpwardImpulse += posVel;

        // Surge naik cepat saat ada suara, mereda perlahan ke atas (tidak menarik asap turun)
        const surgeTarget = Math.min(1, posVel * 0.95);
        const surgeRate = surgeTarget > upwardSurge[i] ? 11.0 : 2.2;
        upwardSurge[i] +=
          (surgeTarget - upwardSurge[i]) * Math.min(1, dt * surgeRate);

        // Thermal wake menjaga energi panas asap tetap naik & memudar halus
        const wakeTarget = Math.max(heights[i], bands[i] * 1.06);
        const wakeRate = wakeTarget > thermalWake[i] ? 8.0 : 1.75;
        thermalWake[i] +=
          (wakeTarget - thermalWake[i]) * Math.min(1, dt * wakeRate);
      }

      // 4. INTEGRASI VELOCITY SATU ARAH KE ATAS (Strict Monotonic Updraft)
      //    Velocity SELALU > 0 sehingga asap hanya bergerak naik & membakar ke atas!
      const avgUpwardImpulse = frameUpwardImpulse / NUM_LOBES;
      const baseSpeed = 0.28 + smoothSmokeModel * 0.20;
      const targetVelocity =
        baseSpeed +
        smoothEnergy * (0.62 + smoothSmokeModel * 0.55) +
        avgUpwardImpulse * (0.55 + smoothSmokeModel * 0.65);

      const velSmooth = targetVelocity > currentVelocity ? 9.5 : 2.4;
      currentVelocity +=
        (targetVelocity - currentVelocity) * Math.min(1, dt * velSmooth);

      flowOffset += currentVelocity * dt;
      wispOffset += (currentVelocity * 1.24 + 0.12) * dt;

      // 5. Interpolasi Hermite S-curve ke tekstur 64x1 untuk GPU
      for (let x = 0; x < TEX_WIDTH; x++) {
        const u = x / (TEX_WIDTH - 1);
        const lobePos = u * (NUM_LOBES - 1);
        const i0 = Math.floor(lobePos);
        const i1 = Math.min(NUM_LOBES - 1, i0 + 1);
        const f = lobePos - i0;
        const s = f * f * (3 - 2 * f);

        const hVal = heights[i0] + (heights[i1] - heights[i0]) * s;
        const wVal = thermalWake[i0] + (thermalWake[i1] - thermalWake[i0]) * s;
        const sVal = upwardSurge[i0] + (upwardSurge[i1] - upwardSurge[i0]) * s;

        const idx = x * 4;
        waveTexData[idx] = Math.min(
          255,
          Math.max(0, Math.round((hVal / 1.15) * 255))
        );
        waveTexData[idx + 1] = Math.min(
          255,
          Math.max(0, Math.round((wVal / 1.2) * 255))
        );
        waveTexData[idx + 2] = Math.min(
          255,
          Math.max(0, Math.round(Math.min(1, sVal) * 255))
        );
        waveTexData[idx + 3] = 255;
      }

      gl.bindTexture(gl.TEXTURE_2D, waveTexture);
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        0,
        TEX_WIDTH,
        1,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        waveTexData
      );

      // Update uniforms & draw
      gl.uniform2f(uResolutionLoc, viewportW, viewportH);
      gl.uniform1f(uFlowOffsetLoc, flowOffset);
      gl.uniform1f(uWispOffsetLoc, wispOffset);
      gl.uniform1f(uVelocityLoc, currentVelocity);
      gl.uniform1f(uEnergyLoc, smoothEnergy);
      gl.uniform1f(uSmokeLoc, smokeIntensityRef.current);
      gl.uniform1f(uSmokeModelLoc, smoothSmokeModel);
      gl.uniform1f(uCurveModeLoc, smoothCurveMode);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    animId = requestAnimationFrame(render);

    return () => {
      if (animId) cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      gl.deleteTexture(waveTexture);
      gl.deleteBuffer(positionBuffer);
      gl.deleteProgram(program);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
    };
  }, []);

  const updatePointer = useCallback((clientX) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    pointerRef.current = {
      active: true,
      x: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
    };
  }, []);

  if (webglFallback) {
    return (
      <div
        className="absolute inset-0 w-full h-full"
        style={{
          background:
            'radial-gradient(ellipse 90% 55% at 50% 72%, #8CE2FF 0%, #245BFF 34%, #09134A 62%, #000000 100%)',
        }}
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      onMouseMove={(e) => updatePointer(e.clientX)}
      onMouseLeave={() => {
        pointerRef.current.active = false;
      }}
      onTouchStart={(e) => {
        if (e.touches[0]) updatePointer(e.touches[0].clientX);
      }}
      onTouchMove={(e) => {
        if (e.touches[0]) updatePointer(e.touches[0].clientX);
      }}
      onTouchEnd={() => {
        pointerRef.current.active = false;
      }}
      className="absolute inset-0 w-full h-full block touch-none"
      aria-label="Interactive WebGL Fluid Wave & Ethereal Blue Smoke on Black"
    />
  );
}

/* ============================================================================
 * 4. INLINE CURVE ICONS (Kubah / Setengah Lingkaran vs Mangkok / Reverse)
 * ============================================================================ */
function DomeCurveIcon({ className = 'w-3.5 h-3.5' }) {
  return (
    <svg viewBox="0 0 20 14" fill="none" className={className} aria-hidden="true">
      <path
        d="M2 12C4.2 4.5 15.8 4.5 18 12"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function BowlCurveIcon({ className = 'w-3.5 h-3.5' }) {
  return (
    <svg viewBox="0 0 20 14" fill="none" className={className} aria-hidden="true">
      <path
        d="M2 3C4.2 10.5 15.8 10.5 18 3"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/* ============================================================================
 * 5. MINIMAL FLOATING AUDIO & SMOKE CONTROL DOCK
 * Hanya menyisakan kontrol Voice Mic, Ambient, Model Asap, Kurva, Sensitivitas
 * ============================================================================ */
function MinimalAudioDock({
  mode,
  setMode,
  micActive,
  micError,
  sensitivity,
  setSensitivity,
  smokeIntensity,
  setSmokeIntensity,
  smokeModel,
  setSmokeModel,
  curveMode,
  setCurveMode,
  layoutMode,
  setLayoutMode,
  liveLevelRef,
}) {
  const [showSliders, setShowSliders] = useState(false);
  const meterBarRef = useRef(null);

  useEffect(() => {
    let rafId;
    const tick = () => {
      if (meterBarRef.current) {
        const pct = Math.min(100, Math.round(liveLevelRef.current * 140));
        meterBarRef.current.style.width = `${pct}%`;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [liveLevelRef]);

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2.5 px-4 w-full max-w-[350px] pointer-events-none">
      {/* Notifikasi singkat jika izin mic ditolak */}
      {micError && (
        <div className="pointer-events-auto w-full px-3.5 py-2 rounded-2xl bg-[#070912]/90 backdrop-blur-xl border border-white/15 text-white/90 text-[12px] flex items-center justify-between gap-2 shadow-lg">
          <span>{micError}</span>
          <button
            type="button"
            onClick={() => setMode('ambient')}
            className="p-1 rounded-full hover:bg-white/10 text-white/75"
            aria-label="Kembali ke Ambient"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Panel Pengaturan Suara, Model Asap, Kurva & Layout (Expandable) */}
      {showSliders && (
        <div className="pointer-events-auto w-full p-4 rounded-2xl bg-[#070912]/88 backdrop-blur-xl border border-white/12 shadow-[0_16px_48px_rgba(0,0,0,0.75)] space-y-3.5 text-white">
          {/* Indikator level suara real-time */}
          <div className="flex items-center gap-2.5">
            <Volume2 className="w-3.5 h-3.5 text-[#8EE6FF] shrink-0" />
            <div className="flex-1 h-1.5 rounded-full bg-white/15 overflow-hidden">
              <div
                ref={meterBarRef}
                className="h-full rounded-full transition-[width] duration-75"
                style={{
                  width: '12%',
                  background:
                    'linear-gradient(90deg, #2454FF 0%, #7CD0FF 55%, #ECFFFF 100%)',
                }}
              />
            </div>
          </div>

          {/* Pilihan Layout: Mobile (sesuai sketsa) vs Fullscreen */}
          <div className="space-y-1.5">
            <div className="text-[11.5px] text-white/65">Layout Tampilan</div>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white/[0.06]">
              <button
                type="button"
                onClick={() => setLayoutMode('mobile')}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-[12px] font-medium transition-all ${
                  layoutMode === 'mobile'
                    ? 'bg-white text-[#080B18] shadow-sm'
                    : 'text-white/70 hover:text-white hover:bg-white/10'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Mobile</span>
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('fullscreen')}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-[12px] font-medium transition-all ${
                  layoutMode === 'fullscreen'
                    ? 'bg-white text-[#080B18] shadow-sm'
                    : 'text-white/70 hover:text-white hover:bg-white/10'
                }`}
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Fullscreen</span>
              </button>
            </div>
          </div>

          {/* Pilihan 2 Model Asap: Lembut vs Bakar (Velocity) */}
          <div className="space-y-1.5">
            <div className="text-[11.5px] text-white/65">Model Asap</div>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white/[0.06]">
              <button
                type="button"
                onClick={() => setSmokeModel('soft')}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-[12px] font-medium transition-all ${
                  smokeModel === 'soft'
                    ? 'bg-white text-[#080B18] shadow-sm'
                    : 'text-white/70 hover:text-white hover:bg-white/10'
                }`}
              >
                <Wind className="w-3.5 h-3.5" />
                <span>Asap Lembut</span>
              </button>
              <button
                type="button"
                onClick={() => setSmokeModel('burn')}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-[12px] font-medium transition-all ${
                  smokeModel === 'burn'
                    ? 'bg-white text-[#080B18] shadow-sm'
                    : 'text-white/70 hover:text-white hover:bg-white/10'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                <span>Asap Bakar</span>
              </button>
            </div>
          </div>

          {/* Pilihan Bentuk Kurva: Mangkok (Deep U-Bowl) vs Kubah (Deep Dome) */}
          <div className="space-y-1.5">
            <div className="text-[11.5px] text-white/65">Bentuk Kurva</div>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white/[0.06]">
              <button
                type="button"
                onClick={() => setCurveMode('bowl')}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-[12px] font-medium transition-all ${
                  curveMode === 'bowl'
                    ? 'bg-white text-[#080B18] shadow-sm'
                    : 'text-white/70 hover:text-white hover:bg-white/10'
                }`}
              >
                <BowlCurveIcon />
                <span>Mangkok</span>
              </button>
              <button
                type="button"
                onClick={() => setCurveMode('dome')}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-[12px] font-medium transition-all ${
                  curveMode === 'dome'
                    ? 'bg-white text-[#080B18] shadow-sm'
                    : 'text-white/70 hover:text-white hover:bg-white/10'
                }`}
              >
                <DomeCurveIcon />
                <span>Kubah</span>
              </button>
            </div>
          </div>

          {/* Sensitivitas Suara */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-[12px] text-white/80">
              <span>Sensitivitas Suara</span>
              <span className="font-medium tabular-nums text-[#C8F6FF]">
                {Math.round(sensitivity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min="0.5"
              max="2.5"
              step="0.05"
              value={sensitivity}
              onChange={(e) => setSensitivity(parseFloat(e.target.value))}
              className="w-full accent-[#8BE2FF] cursor-pointer"
            />
          </div>

          {/* Kabut Asap */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-[12px] text-white/80">
              <span>Kabut Asap</span>
              <span className="font-medium tabular-nums text-[#C8F6FF]">
                {Math.round(smokeIntensity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="1.6"
              step="0.05"
              value={smokeIntensity}
              onChange={(e) => setSmokeIntensity(parseFloat(e.target.value))}
              className="w-full accent-[#8BE2FF] cursor-pointer"
            />
          </div>
        </div>
      )}

      {/* Pill Kontrol Utama: Voice Mic | Ambient | Sliders */}
      <div className="pointer-events-auto flex items-center gap-1 p-1.5 rounded-full bg-[#070912]/80 backdrop-blur-xl border border-white/15 shadow-[0_12px_32px_rgba(0,0,0,0.65)]">
        <button
          type="button"
          onClick={() => setMode('mic')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12.5px] font-medium transition-all duration-200 ${
            mode === 'mic'
              ? 'bg-white text-[#080B18] shadow-sm'
              : 'text-white/80 hover:text-white hover:bg-white/10'
          }`}
        >
          {mode === 'mic' && !micActive ? (
            <MicOff className="w-3.5 h-3.5" />
          ) : (
            <Mic
              className={`w-3.5 h-3.5 ${
                mode === 'mic' && micActive ? 'text-[#2644F8] animate-pulse' : ''
              }`}
            />
          )}
          <span>Voice Mic</span>
        </button>

        <button
          type="button"
          onClick={() => setMode('ambient')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12.5px] font-medium transition-all duration-200 ${
            mode === 'ambient'
              ? 'bg-white text-[#080B18] shadow-sm'
              : 'text-white/80 hover:text-white hover:bg-white/10'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Ambient</span>
        </button>

        <button
          type="button"
          onClick={() => setShowSliders((prev) => !prev)}
          aria-label="Pengaturan suara, model asap, kurva, dan layout"
          className={`p-2 rounded-full transition-colors ${
            showSliders
              ? 'bg-[#6BC6FF] text-[#080B18]'
              : 'text-white/80 hover:text-white hover:bg-white/10'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

/* ============================================================================
 * 6. DEFAULT EXPORT: BLACK STAGE FLUID SMOKE (MOBILE & FULLSCREEN LAYOUT)
 * ============================================================================ */
export default function App() {
  const [mode, setMode] = useState('ambient');
  const [sensitivity, setSensitivity] = useState(1.25);
  const [smokeIntensity, setSmokeIntensity] = useState(1.15);
  const [smokeModel, setSmokeModel] = useState('burn'); // 'burn' | 'soft'
  const [curveMode, setCurveMode] = useState('bowl'); // 'bowl' (Deep U) | 'dome'
  const [layoutMode, setLayoutMode] = useState('mobile'); // 'mobile' | 'fullscreen'

  const { micActive, micError, sampleSpectrum, liveLevelRef } =
    useVoiceSpectrum(mode, sensitivity);

  return (
    <main className="relative w-screen h-screen overflow-hidden select-none bg-[#000000] flex items-center justify-center">
      {layoutMode === 'mobile' ? (
        /* Layout Mobile: viewport portrait hitam murni, fluida mengisi penuh dari tepi bawah
         * dengan lengkungan U-Mangkok yang dalam dan aliran asap vertikal naik ke atas */
        <div className="relative w-full h-full sm:w-[390px] sm:h-[min(820px,calc(100vh-2rem))] bg-[#000000] sm:rounded-[40px] sm:border sm:border-white/[0.12] overflow-hidden shadow-[0_24px_90px_rgba(0,0,0,0.95)]">
          <div className="absolute inset-0">
            <WebGLFluidSmokeCanvas
              sampleSpectrum={sampleSpectrum}
              smokeIntensity={smokeIntensity}
              smokeModel={smokeModel}
              curveMode={curveMode}
            />
          </div>
        </div>
      ) : (
        /* Layout Fullscreen: memenuhi seluruh layar hitam murni */
        <div className="relative w-full h-full bg-[#000000]">
          <WebGLFluidSmokeCanvas
            sampleSpectrum={sampleSpectrum}
            smokeIntensity={smokeIntensity}
            smokeModel={smokeModel}
            curveMode={curveMode}
          />
        </div>
      )}

      {/* Kontrol Minimal (Voice Mic, Ambient, Layout, Model Asap, Kurva, Sensitivitas) */}
      <MinimalAudioDock
        mode={mode}
        setMode={setMode}
        micActive={micActive}
        micError={micError}
        sensitivity={sensitivity}
        setSensitivity={setSensitivity}
        smokeIntensity={smokeIntensity}
        setSmokeIntensity={setSmokeIntensity}
        smokeModel={smokeModel}
        setSmokeModel={setSmokeModel}
        curveMode={curveMode}
        setCurveMode={setCurveMode}
        layoutMode={layoutMode}
        setLayoutMode={setLayoutMode}
        liveLevelRef={liveLevelRef}
      />
    </main>
  );
}