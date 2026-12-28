"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import {
  getCookiePreferencesServerSnapshot,
  getCookiePreferencesVisibility,
  saveAnalyticsConsent,
  subscribeToCookiePreferences,
} from "@/lib/analyticsConsent";

export default function CookieConsent() {
  const isOpen = useSyncExternalStore(
    subscribeToCookiePreferences,
    getCookiePreferencesVisibility,
    getCookiePreferencesServerSnapshot
  );
  const [error, setError] = useState("");

  function choose(consent: "accepted" | "rejected") {
    try {
      saveAnalyticsConsent(consent);
      setError("");
    } catch (saveError) {
      console.error("Unable to save cookie preferences:", saveError);
      setError("We couldn't save your choice. Please check your browser storage settings and try again.");
    }
  }

  if (!isOpen) return null;

  return (
    <section
      aria-label="Cookie preferences"
      aria-describedby="cookie-consent-description"
      className="fixed inset-x-0 bottom-0 z-[70] border-t border-slate-200 bg-white p-4 shadow-[0_-8px_30px_rgba(15,23,42,0.12)] dark:border-slate-700 dark:bg-slate-900 sm:inset-x-5 sm:bottom-5 sm:mx-auto sm:max-w-3xl sm:rounded-2xl sm:border"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-xl">
          <h2 className="font-semibold text-slate-900 dark:text-white">
            Your privacy choices
          </h2>
          <p
            id="cookie-consent-description"
            className="mt-1 text-sm leading-5 text-slate-600 dark:text-slate-300"
          >
            Essential storage keeps MushaLink working. Optional analytics help
            us understand listing views and impressions. You can change this
            choice at any time in Cookie settings.{" "}
            <Link
              href="/privacy"
              className="font-medium text-brand-blue underline dark:text-blue-300"
            >
              Privacy policy
            </Link>
          </p>
          {error && (
            <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">
              {error}
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => choose("rejected")}
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Reject optional
          </button>
          <button
            type="button"
            onClick={() => choose("accepted")}
            className="rounded-lg bg-brand-blue px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-blue-dark"
          >
            Accept analytics
          </button>
        </div>
      </div>
    </section>
  );
}
