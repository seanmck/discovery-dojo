"use client";

import { useEffect, useState } from "react";

const BAR_COUNT = 12;
const SAMPLE_INTERVAL_MS = 100;
const SILENT = { level: 0, bars: Array<number>(BAR_COUNT).fill(0) };

interface MicLevel {
  /** Overall loudness, 0–1. */
  level: number;
  /** Per-band loudness for a small meter, each 0–1. */
  bars: number[];
}

/**
 * Samples the microphone analyser at a UI-friendly rate (not every frame) to
 * drive level meters. Returns silence when there's no active analyser.
 */
export function useMicLevel(analyserNode: AnalyserNode | null): MicLevel {
  const [value, setValue] = useState<MicLevel>(SILENT);

  useEffect(() => {
    if (!analyserNode) return;

    const timeData = new Uint8Array(analyserNode.fftSize);
    const freqData = new Uint8Array(analyserNode.frequencyBinCount);
    // Speech energy sits in the lower bins; ignore the mostly-empty top half.
    const usableBins = Math.floor(freqData.length / 2);
    const binsPerBar = Math.max(1, Math.floor(usableBins / BAR_COUNT));

    const interval = setInterval(() => {
      analyserNode.getByteTimeDomainData(timeData);
      let sumSquares = 0;
      for (const sample of timeData) {
        const normalized = (sample - 128) / 128;
        sumSquares += normalized * normalized;
      }
      const rms = Math.sqrt(sumSquares / timeData.length);

      analyserNode.getByteFrequencyData(freqData);
      const bars = Array.from({ length: BAR_COUNT }, (_, bar) => {
        let sum = 0;
        for (let i = 0; i < binsPerBar; i += 1) {
          sum += freqData[bar * binsPerBar + i] ?? 0;
        }
        return sum / binsPerBar / 255;
      });

      setValue({ level: Math.min(1, rms * 8), bars });
    }, SAMPLE_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [analyserNode]);

  return analyserNode ? value : SILENT;
}
