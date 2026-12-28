export const ANALYTICS_CONSENT_KEY = "mushalink-analytics-consent";
export const ANALYTICS_CONSENT_EVENT = "mushalink:analytics-consent-change";
export const OPEN_COOKIE_SETTINGS_EVENT = "mushalink:open-cookie-settings";

export type AnalyticsConsent = "accepted" | "rejected" | null;

let preferencesForcedOpen = false;

export function getAnalyticsConsent(): AnalyticsConsent {
  try {
    const value = window.localStorage.getItem(ANALYTICS_CONSENT_KEY);
    return value === "accepted" || value === "rejected" ? value : null;
  } catch (error) {
    console.warn("Unable to read analytics consent:", error);
    return null;
  }
}

export function getCookiePreferencesVisibility() {
  return preferencesForcedOpen || getAnalyticsConsent() === null;
}

export function subscribeToCookiePreferences(notify: () => void) {
  const openPreferences = () => {
    preferencesForcedOpen = true;
    notify();
  };
  const consentChanged = () => {
    preferencesForcedOpen = false;
    notify();
  };
  const storageChanged = (event: StorageEvent) => {
    if (event.key === ANALYTICS_CONSENT_KEY) {
      preferencesForcedOpen = false;
      notify();
    }
  };

  window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, openPreferences);
  window.addEventListener(ANALYTICS_CONSENT_EVENT, consentChanged);
  window.addEventListener("storage", storageChanged);

  return () => {
    window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, openPreferences);
    window.removeEventListener(ANALYTICS_CONSENT_EVENT, consentChanged);
    window.removeEventListener("storage", storageChanged);
  };
}

export function getCookiePreferencesServerSnapshot() {
  return false;
}

export function hasAnalyticsConsent() {
  return getAnalyticsConsent() === "accepted";
}

export function subscribeToAnalyticsConsentChanges(notify: () => void) {
  const storageChanged = (event: StorageEvent) => {
    if (event.key === ANALYTICS_CONSENT_KEY) {
      notify();
    }
  };

  window.addEventListener(ANALYTICS_CONSENT_EVENT, notify);
  window.addEventListener("storage", storageChanged);

  return () => {
    window.removeEventListener(ANALYTICS_CONSENT_EVENT, notify);
    window.removeEventListener("storage", storageChanged);
  };
}

export function saveAnalyticsConsent(consent: Exclude<AnalyticsConsent, null>) {
  window.localStorage.setItem(ANALYTICS_CONSENT_KEY, consent);

  if (consent === "rejected") {
    try {
      window.localStorage.removeItem("musha-analytics-visitor");
    } catch (error) {
      console.warn("Unable to clear analytics visitor key:", error);
    }
  }

  window.dispatchEvent(new Event(ANALYTICS_CONSENT_EVENT));
}

export function getAnalyticsVisitorKey() {
  const storageKey = "musha-analytics-visitor";

  try {
    const savedKey = window.localStorage.getItem(storageKey);
    if (savedKey) return savedKey;

    const newKey = typeof window.crypto.randomUUID === "function"
      ? window.crypto.randomUUID()
      : `visitor-${Date.now()}-${Math.random().toString(36).slice(2)}`;

    window.localStorage.setItem(storageKey, newKey);
    return newKey;
  } catch (error) {
    console.warn("Unable to persist analytics visitor key:", error);
    return `visitor-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}
