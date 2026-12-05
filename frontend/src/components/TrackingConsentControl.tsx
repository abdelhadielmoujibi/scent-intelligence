"use client";

import { useState } from "react";
import { ShieldCheck, X } from "lucide-react";
import { useTracking } from "@/context/TrackingContext";

export function TrackingConsentControl() {
  const { analyticsConsent, consentReady, setAnalyticsConsent } = useTracking();
  const [open, setOpen] = useState(false);

  if (!consentReady) return null;

  if (analyticsConsent !== "unknown" && !open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-4 left-4 z-[100] border border-[#D4D4D4] bg-white px-3 py-2 text-[10px] uppercase tracking-[0.14em] text-[#4A4A4A] shadow-sm hover:border-black hover:text-black"
        aria-label="Open privacy settings"
      >
        Privacy Settings
      </button>
    );
  }

  const granted = analyticsConsent === "granted";

  return (
    <section
      role="dialog"
      aria-labelledby="tracking-consent-title"
      aria-describedby="tracking-consent-description"
      className="fixed bottom-4 right-4 left-4 z-[100] max-h-[80vh] overflow-y-auto border border-[#D4D4D4] bg-white p-5 shadow-xl sm:left-auto sm:w-[min(30rem,calc(100vw-2rem))]"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <h2 id="tracking-consent-title" className="text-xs font-semibold uppercase tracking-[0.16em]">
            Optional Store Analytics
          </h2>
        </div>
        {analyticsConsent !== "unknown" && (
          <button type="button" onClick={() => setOpen(false)} aria-label="Close privacy settings">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <p id="tracking-consent-description" className="mt-3 text-xs leading-relaxed text-[#555555]">
        If enabled, ABIR records page visits, time on pages, and successful search, bag, and checkout actions. A first-party
        pseudonymous visit ID, browser category, and your device timezone setting may be used; signed-in visits can be linked
        to your account. Search text, contact details, GPS coordinates, and location history are not sent. This choice is
        optional and does not affect shopping or checkout.
      </p>
      {granted && (
        <p className="mt-2 text-[11px] text-[#767676]">
          Turning analytics off stops new event collection. Records collected while enabled remain available for store measurement.
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {granted ? (
          <>
            <button
              type="button"
              onClick={() => { setAnalyticsConsent("denied"); setOpen(false); }}
              className="border border-black bg-black px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white"
            >
              Turn Analytics Off
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="border border-[#D4D4D4] px-4 py-2.5 text-[10px] uppercase tracking-[0.14em]"
            >
              Keep Enabled
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => { setAnalyticsConsent("granted"); setOpen(false); }}
              className="border border-black bg-black px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white"
            >
              Allow Optional Analytics
            </button>
            <button
              type="button"
              onClick={() => { setAnalyticsConsent("denied"); setOpen(false); }}
              className="border border-[#D4D4D4] px-4 py-2.5 text-[10px] uppercase tracking-[0.14em]"
            >
              {analyticsConsent === "denied" ? "Keep Disabled" : "Decline"}
            </button>
          </>
        )}
      </div>
    </section>
  );
}
