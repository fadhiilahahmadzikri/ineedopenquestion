'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useMachine } from '@xstate/react';
import {
  classifyCameraError,
  hasMultipleVideoInputs,
  requestCameraStream,
  type CameraFacingMode,
} from '../lib/camera-permission';
import { captureVideoFrameAsBlob, type EncodedSelfieCapture } from '../lib/image-encode';
import { selfieCameraMachine } from './camera.machine';

export type SelfieCameraStage = 'idle' | 'starting' | 'live' | 'preview' | 'blocked';

export function useSelfieCamera(ratioValue: number) {
  const [snapshot, send] = useMachine(selfieCameraMachine);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const requestGenRef = useRef(0);

  const [captured, setCaptured] = useState<EncodedSelfieCapture | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const stage = snapshot.value as SelfieCameraStage;

  const stopCameraTracks = useCallback(() => {
    const stream = streamRef.current;
    if (stream) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const revokePreview = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewUrl(null);
    setCaptured(null);
  }, []);

  const acquireStream = useCallback(
    async (facingMode: CameraFacingMode) => {
      const gen = requestGenRef.current + 1;
      requestGenRef.current = gen;
      stopCameraTracks();
      revokePreview();

      try {
        const stream = await requestCameraStream(facingMode);
        if (requestGenRef.current !== gen) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        streamRef.current = stream;
        const canFlip = await hasMultipleVideoInputs();
        if (requestGenRef.current !== gen) {
          for (const track of stream.getTracks()) track.stop();
          streamRef.current = null;
          return;
        }
        send({ type: 'STREAM_READY', canFlip });
      } catch (err) {
        if (requestGenRef.current !== gen) return;
        send({ type: 'STREAM_FAILED', reason: classifyCameraError(err) });
      }
    },
    [revokePreview, send, stopCameraTracks],
  );

  const openCamera = useCallback(() => {
    send({ type: 'OPEN' });
    void acquireStream(snapshot.context.facingMode);
  }, [acquireStream, send, snapshot.context.facingMode]);

  const closeCamera = useCallback(() => {
    requestGenRef.current += 1;
    stopCameraTracks();
    revokePreview();
    send({ type: 'CLOSE' });
  }, [revokePreview, send, stopCameraTracks]);

  const flipCamera = useCallback(() => {
    const nextFacing: CameraFacingMode =
      snapshot.context.facingMode === 'user' ? 'environment' : 'user';
    send({ type: 'FLIP' });
    void acquireStream(nextFacing);
  }, [acquireStream, send, snapshot.context.facingMode]);

  const retryCamera = useCallback(() => {
    send({ type: 'RETRY' });
    void acquireStream(snapshot.context.facingMode);
  }, [acquireStream, send, snapshot.context.facingMode]);

  const retakePhoto = useCallback(() => {
    send({ type: 'RETAKE' });
    void acquireStream(snapshot.context.facingMode);
  }, [acquireStream, send, snapshot.context.facingMode]);

  const takePhoto = useCallback(
    async (fallbackErrorMsg: string) => {
      const video = videoRef.current;
      if (!video || stage !== 'live') return;
      try {
        const encoded = await captureVideoFrameAsBlob(video, ratioValue);
        const objUrl = URL.createObjectURL(encoded.blob);
        stopCameraTracks();
        revokePreview();
        previewUrlRef.current = objUrl;
        setCaptured(encoded);
        setPreviewUrl(objUrl);
        send({ type: 'CAPTURE_OK' });
      } catch (err) {
        send({
          type: 'CAPTURE_FAILED',
          message: err instanceof Error ? err.message : fallbackErrorMsg,
        });
      }
    },
    [ratioValue, revokePreview, send, stage, stopCameraTracks],
  );

  useEffect(() => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (stage !== 'live' || !video || !stream) return;

    if (video.srcObject !== stream) {
      video.srcObject = stream;
    }
    void Promise.resolve(video.play()).catch(() => {});
  }, [stage]);

  useEffect(() => {
    return () => {
      requestGenRef.current += 1;
      stopCameraTracks();
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, [stopCameraTracks]);

  return {
    stage,
    isOpen: stage !== 'idle',
    facingMode: snapshot.context.facingMode,
    canFlip: snapshot.context.canFlip,
    blockedReason: snapshot.context.blockedReason,
    captureError: snapshot.context.captureError,
    videoRef,
    captured,
    previewUrl,
    openCamera,
    closeCamera,
    flipCamera,
    retryCamera,
    retakePhoto,
    takePhoto,
  };
}
