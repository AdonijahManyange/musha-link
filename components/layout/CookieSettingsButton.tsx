"use client";

import { OPEN_COOKIE_SETTINGS_EVENT } from "@/lib/analyticsConsent";

export default function CookieSettingsButton() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS_EVENT))}
      className="text-left transition-colors hover:text-brand-blue dark:hover:text-blue-400"
    >
      Cookie settings
    </button>
  );
}
