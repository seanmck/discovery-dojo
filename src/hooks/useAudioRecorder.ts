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

      // Barge-in tuning. Voice-activity detection runs while the persona is
      // speaking so the user can interrupt — but the persona's own audio leaks
      // back through the speakers and would otherwise interrupt itself. To tell
      // a real interruption from echo we measure the echo level during playback
      // and require the mic to clear it by a solid margin, sustained well beyond
      // a single syllable of echo.
      const samples = new Uint8Array(analyser.fftSize);
      let noiseFloor = 0.008; // ambient level, adapted while mic is idle
      let echoLevel = 0.02; // playback echo level, adapted while persona speaks
      let voiceStartedAt: number | null = null;
      let detectingSince: number | null = null;
      let triggered = false;

      const CALIBRATION_MS = 300; // settle echoLevel before any barge-in can fire
      const SUSTAIN_MS = 650; // user must stay above threshold this long to interrupt
      const ABS_MIN = 0.05; // hard floor — quiet echo can never qualify
      const ECHO_MARGIN = 1.9; // required headroom above the measured echo level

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
          detectingSince = null;
          triggered = false;
          echoLevel = Math.max(noiseFloor, 0.02);
        } else {
          detectingSince ??= performance.now();
          const calibrating =
            performance.now() - detectingSince < CALIBRATION_MS;
          const threshold = Math.max(
            ABS_MIN,
            echoLevel * ECHO_MARGIN,
            noiseFloor * 3,
          );

          if (calibrating || rms < threshold) {
            // Below the barge-in threshold: this is echo, not the user. Track it
            // so the threshold rides above the persona's current volume.
            echoLevel = echoLevel * 0.9 + rms * 0.1;
            voiceStartedAt = null;
            if (rms < threshold * 0.65) triggered = false;
          } else {
            voiceStartedAt ??= performance.now();
            if (!triggered && performance.now() - voiceStartedAt >= SUSTAIN_MS) {
              triggered = true;
              onVoiceActivityRef.current?.();
            }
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
