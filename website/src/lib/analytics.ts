// Custom events for Umami (components/Analytics.astro). Does nothing when the tracker isn't loaded:
// no website ID set, another domain (localhost, previews), or blocked by an ad blocker.

declare global {
  interface Window {
    umami?: { track(event: string, data?: Record<string, string>): void };
  }
}

export function trackEvent(event: string, data?: Record<string, string>): void {
  try {
    window.umami?.track(event, data);
  } catch {
    // Analytics must never break the page.
  }
}
