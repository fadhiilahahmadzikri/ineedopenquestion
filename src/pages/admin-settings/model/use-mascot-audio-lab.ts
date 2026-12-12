'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export function useMascotAudioLab() {
  const audioAnalyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const [micActive, setMicActive] = useState(false);
  const [audioFileName, setAudioFileName] = useState<string | null>(null);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  const cleanupAudioGraph = useCallback(() => {
    audioAnalyserRef.current = null;
    if (micStreamRef.current) {
      for (const track of micStreamRef.current.getTracks()) {
        track.stop();
      }
      micStreamRef.current = null;
    }
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.src = '';
      audioElRef.current = null;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setMicActive(false);
    setAudioPlaying(false);
  }, []);

  useEffect(() => cleanupAudioGraph, [cleanupAudioGraph]);

  const startMicSync = useCallback(async () => {
    if (micActive) {
      cleanupAudioGraph();
      return;
    }
    cleanupAudioGraph();
    setAudioError(null);
    setAudioFileName(null);
    try {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setAudioError('Browser ini tidak mendukung akses mikrofon live.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new AudioContext();
      if (ctx.state === 'suspended') await ctx.resume();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.68;
      source.connect(analyser);

      micStreamRef.current = stream;
      audioCtxRef.current = ctx;
      audioAnalyserRef.current = analyser;
      setMicActive(true);
    } catch {
      setAudioError('Izin mikrofon ditolak atau perangkat suara tidak tersedia.');
      cleanupAudioGraph();
    }
  }, [cleanupAudioGraph, micActive]);

  const playAudioFile = useCallback(
    async (file: File) => {
      cleanupAudioGraph();
      setAudioError(null);
      try {
        const url = URL.createObjectURL(file);
        const el = new Audio(url);
        el.crossOrigin = 'anonymous';
        const ctx = new AudioContext();
        if (ctx.state === 'suspended') await ctx.resume();
        const source = ctx.createMediaElementSource(el);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.65;
        source.connect(analyser);
        analyser.connect(ctx.destination);

        objectUrlRef.current = url;
        audioElRef.current = el;
        audioCtxRef.current = ctx;
        audioAnalyserRef.current = analyser;
        setAudioFileName(file.name);

        el.onended = () => {
          setAudioPlaying(false);
        };
        await el.play();
        setAudioPlaying(true);
      } catch {
        setAudioError('Gagal memutar file audio untuk sinkronisasi bibir.');
        cleanupAudioGraph();
      }
    },
    [cleanupAudioGraph],
  );

  return {
    audioAnalyserRef,
    micActive,
    audioFileName,
    audioPlaying,
    audioError,
    startMicSync,
    playAudioFile,
    stopAudioLab: cleanupAudioGraph,
  };
}
