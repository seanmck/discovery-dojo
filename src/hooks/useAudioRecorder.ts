"use client";

import { useState, useRef, useCallback, useEffect } from "react";

interface UseAudioRecorderOptions {
  detectVoiceActivity?: boolean;
  onVoiceActivity?: () => void;
}

interface UseAudioRecorderReturn {
  isRecording: boolean;
  analyserNode: AnalyserNode | null;
  startRecording: () => Promise<boolean>;
  stopRecording: () => void;
  error: string | null;
}

export function useAudioRecorder({
  detectVoiceActivity = false,
  onVoiceActivity,
}: UseAudioRecorderOptions = {}): UseAudioRecorderReturn {
  const [isRecording, setIsRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analyserNode, setAnalyserNode] = useState<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const detectVoiceActivityRef = useRef(detectVoiceActivity);
  const onVoiceActivityRef = useRef(onVoiceActivity);

  useEffect(() => {
    detectVoiceActivityRef.current = detectVoiceActivity;
    onVoiceActivityRef.current = onVoiceActivity;
  }, [detectVoiceActivity, onVoiceActivity]);

  const stopMonitoring = useCallback(() => {
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
  }, []);

  const stopRecording = useCallback(() => {
    stopMonitoring();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    void audioContextRef.current?.close();
    audioContextRef.current = null;
    setAnalyserNode(null);
    setIsRecording(false);
  }, [stopMonitoring]);

  const startRecording = useCallback(async () => {
    if (streamRef.current) return true;

    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const audioContext = new AudioContext();
      audioContextRef.current = audioContext;
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.2;
      source.connect(analyser);
      setAnalyserNode(analyser);

      const samples = new Uint8Array(analyser.fftSize);
      let noiseFloor = 0.008;
      let voiceStartedAt: number | null = null;
      let triggered = false;

      const monitor = () => {
        analyser.getByteTimeDomainData(samples);
        let sumSquares = 0;
        for (const sample of samples) {
          const normalized = (sample - 128) / 128;
          sumSquares += normalized * normalized;
        }
        const rms = Math.sqrt(sumSquares / samples.length);

        if (!detectVoiceActivityRef.current) {
          noiseFloor = noiseFloor * 0.95 + rms * 0.05;
          voiceStartedAt = null;
          triggered = false;
        } else {
          const threshold = Math.max(0.025, noiseFloor * 2.5);
          if (rms >= threshold) {
            voiceStartedAt ??= performance.now();
            if (!triggered && performance.now() - voiceStartedAt >= 220) {
              triggered = true;
              onVoiceActivityRef.current?.();
            }
          } else {
            voiceStartedAt = null;
            if (rms < threshold * 0.65) triggered = false;
          }
        }

        animationFrameRef.current = requestAnimationFrame(monitor);
      };

      monitor();
      setIsRecording(true);
      return true;
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Failed to access microphone",
      );
      return false;
    }
  }, []);

  useEffect(() => stopRecording, [stopRecording]);

  return {
    isRecording,
    analyserNode,
    startRecording,
    stopRecording,
    error,
  };
}
