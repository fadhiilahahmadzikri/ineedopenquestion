'use client';

import { INTENT_TRANSITION_CONFIG } from '@/shared/config';
import { getAudioContextConstructor } from '@/shared/lib/voice';
import {
  POP_WOOD_BUTTON_POP_STEPS,
  POP_WOOD_CUE_STEPS,
  type PopWoodStep,
} from './comet-audio-presets';
import type { CometSfxCueKey } from './types';

const MIN_GAIN = 0.0001;
const BUS_FADEOUT_SEC = 0.032;
const BUS_DISCONNECT_DELAY_MS = 60;
const NOISE_BUFFER_DURATION_SEC = 1.6;
const STOP_TAIL_SEC = 0.02;

function scheduleDecayEnvelope(
  param: AudioParam,
  startTime: number,
  attackEndTime: number,
  peakGain: number,
  decayEndTime: number,
): void {
  param.setValueAtTime(MIN_GAIN, startTime);
  param.linearRampToValueAtTime(peakGain, attackEndTime);
  param.exponentialRampToValueAtTime(MIN_GAIN, decayEndTime);
}

/**
 * Procedural Pop Wood ("marimba") Web Audio SFX engine synchronized to
 * the cosmic comet transition timeline with per-transition bus isolation.
 */
export class CometPopWoodAudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private airSend: GainNode | null = null;
  private transitionBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private busCleanupTimers = new Set<number>();
  private enabled = true;

  /**
   * Lazily constructs the Web Audio graph and resumes suspended contexts.
   * Must be called inside a user gesture handler to satisfy browser autoplay policy.
   */
  unlock(): boolean {
    try {
      const AudioCtx = getAudioContextConstructor();
      if (!AudioCtx) return false;

      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.buildAudioGraph(this.ctx);
      }

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx.state === 'running';
    } catch {
      return false;
    }
  }

  /** Enables or mutes output gain smoothly. */
  setEnabled(flag: boolean): void {
    this.enabled = Boolean(flag);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(
        this.enabled ? INTENT_TRANSITION_CONFIG.AUDIO_MASTER_GAIN : MIN_GAIN,
        this.ctx.currentTime,
        0.02,
      );
    }
  }

  /**
   * Isolates audio per transition by smoothly fading out any previous bus over 32ms
   * and binding subsequent cues onto a fresh gain bus.
   */
  beginTransition(): void {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const oldBus = this.transitionBus;
    if (oldBus) {
      try {
        oldBus.gain.cancelScheduledValues(now);
        oldBus.gain.setValueAtTime(Math.max(oldBus.gain.value, MIN_GAIN), now);
        oldBus.gain.exponentialRampToValueAtTime(MIN_GAIN, now + BUS_FADEOUT_SEC);
        const timerId = window.setTimeout(() => {
          this.busCleanupTimers.delete(timerId);
          try {
            oldBus.disconnect();
          } catch {
            // Node already disconnected
          }
        }, BUS_DISCONNECT_DELAY_MS);
        this.busCleanupTimers.add(timerId);
      } catch {
        // Ignore ramp failure when context is closing
      }
    }

    this.transitionBus = this.ctx.createGain();
    this.transitionBus.gain.value = 1.0;
    this.transitionBus.connect(this.master);
  }

  /** Plays the crisp Pop Wood tactile tap for immediate UI confirmation. */
  playButtonPop(): void {
    const t = this.preparePlaybackTime();
    if (t === null) return;
    this.scheduleSteps(t, POP_WOOD_BUTTON_POP_STEPS, false);
  }

  /** Dispatches a single choreography Pop Wood cue by normalized stage key. */
  playCue(cue: CometSfxCueKey): void {
    const t = this.preparePlaybackTime();
    if (t === null) return;
    this.scheduleSteps(t, POP_WOOD_CUE_STEPS[cue], true);
  }

  /** Releases pending bus timers and closes owned AudioContext cleanly. */
  dispose(): void {
    for (const timerId of this.busCleanupTimers) {
      window.clearTimeout(timerId);
    }
    this.busCleanupTimers.clear();

    const ctx = this.ctx;
    this.ctx = null;
    this.master = null;
    this.airSend = null;
    this.transitionBus = null;
    this.noiseBuffer = null;

    if (ctx && typeof ctx.close === 'function') {
      void ctx.close().catch(() => {});
    }
  }

  private buildAudioGraph(ctx: AudioContext): void {
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -12;
    compressor.knee.value = 14;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.12;

    this.master = ctx.createGain();
    this.master.gain.value = this.enabled
      ? INTENT_TRANSITION_CONFIG.AUDIO_MASTER_GAIN
      : MIN_GAIN;
    this.master.connect(compressor);
    compressor.connect(ctx.destination);

    // Single-tap room slap without feedback loop to avoid tail buildup
    this.airSend = ctx.createGain();
    this.airSend.gain.value = 0.12;

    const slapDelay = ctx.createDelay(0.5);
    slapDelay.delayTime.value = 0.075;

    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 780;

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 3300;

    this.airSend.connect(slapDelay);
    slapDelay.connect(highpass);
    highpass.connect(lowpass);
    lowpass.connect(this.master);

    this.transitionBus = ctx.createGain();
    this.transitionBus.gain.value = 1.0;
    this.transitionBus.connect(this.master);

    const sampleRate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * NOISE_BUFFER_DURATION_SEC));
    this.noiseBuffer = ctx.createBuffer(1, length, sampleRate);
    const channel = this.noiseBuffer.getChannelData(0);
    let prev = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      prev = 0.72 * prev + 0.28 * white;
      channel[i] = prev * 0.65;
    }
  }

  private preparePlaybackTime(): number | null {
    if (!this.enabled) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx) return null;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
      return null;
    }
    return this.ctx.state === 'running' ? this.ctx.currentTime : null;
  }

  private destination(useBus: boolean): GainNode | null {
    return useBus && this.transitionBus ? this.transitionBus : this.master;
  }

  private sendAir(source: AudioNode, air: number): void {
    if (!this.ctx || !this.airSend || air <= 0) return;
    const sendGain = this.ctx.createGain();
    sendGain.gain.value = air;
    source.connect(sendGain);
    sendGain.connect(this.airSend);
  }

  private scheduleSteps(baseTime: number, steps: readonly PopWoodStep[], useBus: boolean): void {
    const dest = this.destination(useBus);
    if (!this.ctx || !dest) return;

    for (const step of steps) {
      const startTime = baseTime + step.offset;
      switch (step.kind) {
        case 'wood':
          this.playWoodPluck(dest, startTime, step);
          break;
        case 'pop':
          this.playPitchPop(dest, startTime, step);
          break;
        case 'bell':
          this.playBellTone(dest, startTime, step);
          break;
        case 'air':
          this.playAirSweep(dest, startTime, step);
          break;
      }
    }
  }

  private playWoodPluck(
    dest: GainNode,
    startTime: number,
    step: Extract<PopWoodStep, { kind: 'wood' }>,
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const click = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    const clickEnv = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(step.freq, startTime);

    click.type = 'triangle';
    click.frequency.setValueAtTime(step.freq * 3.98, startTime);

    scheduleDecayEnvelope(
      clickEnv.gain,
      startTime,
      startTime + 0.003,
      step.gain * 0.28,
      startTime + 0.022,
    );
    scheduleDecayEnvelope(
      env.gain,
      startTime,
      startTime + 0.005,
      step.gain,
      startTime + step.duration,
    );

    osc.connect(env);
    click.connect(clickEnv);
    clickEnv.connect(dest);
    env.connect(dest);
    this.sendAir(env, step.air);

    osc.start(startTime);
    click.start(startTime);
    osc.stop(startTime + step.duration + STOP_TAIL_SEC);
    click.stop(startTime + 0.03);
  }

  private playPitchPop(
    dest: GainNode,
    startTime: number,
    step: Extract<PopWoodStep, { kind: 'pop' }>,
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();

    osc.type = step.type ?? 'sine';
    osc.frequency.setValueAtTime(Math.max(30, step.f0), startTime);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(30, step.f1),
      startTime + step.duration * 0.85,
    );

    scheduleDecayEnvelope(
      env.gain,
      startTime,
      startTime + Math.min(0.008, step.duration * 0.18),
      step.gain,
      startTime + step.duration,
    );

    osc.connect(env);
    env.connect(dest);
    this.sendAir(env, step.air);

    osc.start(startTime);
    osc.stop(startTime + step.duration + STOP_TAIL_SEC);
  }

  private playBellTone(
    dest: GainNode,
    startTime: number,
    step: Extract<PopWoodStep, { kind: 'bell' }>,
  ): void {
    if (!this.ctx) return;
    const ratio = step.ratio ?? 2.756;
    const overtoneGain = step.overtoneGain ?? 0.22;
    const attack = step.attack ?? 0.006;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    const shimmerEnv = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(step.freq, startTime);

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(step.freq * ratio, startTime);

    scheduleDecayEnvelope(
      shimmerEnv.gain,
      startTime,
      startTime + Math.min(0.006, attack),
      step.gain * overtoneGain,
      startTime + Math.min(0.11, step.duration * 0.45),
    );
    scheduleDecayEnvelope(env.gain, startTime, startTime + attack, step.gain, startTime + step.duration);

    osc1.connect(env);
    osc2.connect(shimmerEnv);
    shimmerEnv.connect(dest);
    env.connect(dest);
    this.sendAir(env, step.air);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + step.duration + STOP_TAIL_SEC);
    osc2.stop(startTime + step.duration + STOP_TAIL_SEC);
  }

  private playAirSweep(
    dest: GainNode,
    startTime: number,
    step: Extract<PopWoodStep, { kind: 'air' }>,
  ): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = step.filterType ?? 'bandpass';
    filter.Q.value = step.q;
    filter.frequency.setValueAtTime(Math.max(60, step.f0), startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, step.f1), startTime + step.duration);

    const env = this.ctx.createGain();
    scheduleDecayEnvelope(
      env.gain,
      startTime,
      startTime + step.duration * 0.25,
      step.gain,
      startTime + step.duration,
    );

    src.connect(filter);
    filter.connect(env);
    env.connect(dest);

    src.start(startTime);
    src.stop(startTime + step.duration + STOP_TAIL_SEC);
  }
}

export const cometPopWoodSfx = new CometPopWoodAudioEngine();
