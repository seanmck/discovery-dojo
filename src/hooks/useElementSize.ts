"use client";

import { useEffect, useState } from "react";

interface Size {
  width: number;
  height: number;
}

/** Tracks an element's content box. `initial` is used until the first measurement. */
export function useElementSize(
  ref: React.RefObject<HTMLElement | null>,
  initial: Size = { width: 1280, height: 800 },
): Size {
  const [size, setSize] = useState(initial);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.round(entry.contentRect.width);
      const height = Math.round(entry.contentRect.height);
      setSize((current) =>
        current.width === width && current.height === height
          ? current
          : { width, height },
      );
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);

  return size;
}
