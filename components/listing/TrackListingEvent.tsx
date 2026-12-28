"use client";

import { useEffect } from "react";
import {
  getAnalyticsVisitorKey,
  hasAnalyticsConsent,
  subscribeToAnalyticsConsentChanges,
} from "@/lib/analyticsConsent";

export default function TrackListingEvent({
  listingId,
  type,
}: {
  listingId: string;
  type: "VIEW" | "IMPRESSION";
}) {
  useEffect(() => {
    const sendEvent = () => {
      if (!hasAnalyticsConsent()) return;

      void fetch("/api/analytics/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listingId,
          visitorKey: getAnalyticsVisitorKey(),
          type,
        }),
        keepalive: true,
      }).then((response) => {
        if (!response.ok) {
          console.error("Listing analytics request failed:", response.status);
        }
      }).catch((error) => {
        console.error("Listing analytics request could not be sent:", error);
      });
    };

    sendEvent();
    return subscribeToAnalyticsConsentChanges(sendEvent);
  }, [listingId, type]);

  return null;
}
