type EventData = Record<string, string | number | boolean>;

declare global {
  interface Window {
    umami?: {
      track: (name: string, data?: EventData) => void;
      identify: (id: string, data?: EventData) => void;
    };
  }
}

// No-ops when Umami isn't configured, blocked by the browser, or not yet loaded.
export function trackEvent(name: string, data?: EventData) {
  if (typeof window === "undefined") return;
  try {
    window.umami?.track(name, data);
  } catch {
    // Analytics must never break the app.
  }
}

// Pass an opaque ID only — never email, name, or other PII.
export function identifyUser(id: string) {
  if (typeof window === "undefined") return;
  try {
    window.umami?.identify(id);
  } catch {
    // Analytics must never break the app.
  }
}
