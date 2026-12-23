// Privacy-aware, first-party analytics. No fingerprinting, no PII.
// A random session id in localStorage is the only identifier stored.
const SID_KEY = 'smpn1_analytics_sid';
const SS_KEY = 'smpn1_analytics_session';

function sessionId(): string {
  try {
    const existing = localStorage.getItem(SID_KEY);
    if (existing) return existing;
    const created: string = (crypto as any).randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(SID_KEY, created);
    return created;
  } catch {
    return 'anon';
  }
}

function screenClass() {
  const w = window.innerWidth;
  if (w < 640) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
}

function utm() {
  const p = new URLSearchParams(window.location.search);
  return {
    utm_source: p.get('utm_source') || undefined,
    utm_medium: p.get('utm_medium') || undefined,
    utm_campaign: p.get('utm_campaign') || undefined,
  };
}

export function track(event_type: string, extra: Record<string, unknown> = {}) {
  try {
    const body = JSON.stringify({
      event_type,
      path: window.location.pathname + window.location.search,
      referrer: document.referrer || undefined,
      session_id: sessionId(),
      screen_class: screenClass(),
      ...utm(),
      ...extra,
    });
    fetch('/api/analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* analytics must never break the UI */
  }
}

/** Fires session_start once per browser tab session. */
export function startSession() {
  try {
    if (sessionStorage.getItem(SS_KEY)) return;
    sessionStorage.setItem(SS_KEY, '1');
    track('session_start');
  } catch {
    /* ignore */
  }
}
