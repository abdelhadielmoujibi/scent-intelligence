"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useTracking } from "@/context/TrackingContext";

export interface CouponOffer {
  code: string;
  percent_off: number;
  expires_at: string;
}

interface OfferContextValue {
  offer: CouponOffer | null;
  modalOpen: boolean;
  closeModal: () => void;
  clearOffer: () => void;
}

const OFFER_KEY = "abir_coupon_offer_v1";
const DECIDED_KEY = "abir_offer_decided_session_v1";
const FIRST_ASK_DELAY_MS = 2500;
const MIN_ASK_INTERVAL_MS = 20000;

function readStoredOffer(): CouponOffer | null {
  try {
    const raw = localStorage.getItem(OFFER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CouponOffer;
    if (!parsed?.code || !parsed.expires_at || new Date(parsed.expires_at).getTime() <= Date.now()) {
      localStorage.removeItem(OFFER_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function storeOffer(offer: CouponOffer | null) {
  try {
    if (offer) localStorage.setItem(OFFER_KEY, JSON.stringify(offer));
    else localStorage.removeItem(OFFER_KEY);
  } catch {
    // The coupon still works for this page view if storage is unavailable.
  }
}

function decidedFor(sessionId: number): boolean {
  try {
    return sessionStorage.getItem(DECIDED_KEY) === String(sessionId);
  } catch {
    return false;
  }
}

function markDecided(sessionId: number) {
  try {
    sessionStorage.setItem(DECIDED_KEY, String(sessionId));
  } catch {
    // Worst case the browser asks again; the server returns the same decision.
  }
}

const OfferContext = createContext<OfferContextValue | null>(null);

export function OfferProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const { accessToken, authMode } = useAuth();
  const { session, analyticsConsent } = useTracking();
  const [offer, setOffer] = useState<CouponOffer | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const lastAskRef = useRef(0);
  const inFlightRef = useRef(false);

  useEffect(() => {
    setOffer(readStoredOffer());
  }, []);

  // Ask the backend whether the model-driven decision for this visit is ready.
  // The server decides once per session; the browser only polls politely.
  const askForOffer = useCallback(async () => {
    if (analyticsConsent !== "granted" || !session?.backendConnected || !session.id) return;
    if (inFlightRef.current || decidedFor(session.id) || readStoredOffer()) return;
    const now = Date.now();
    if (now - lastAskRef.current < MIN_ASK_INTERVAL_MS) return;
    lastAskRef.current = now;
    inFlightRef.current = true;
    const sessionId = session.id;
    try {
      const response = await fetch(`/api/offers/sessions/${sessionId}/evaluate`, {
        method: "POST",
        headers: {
          "X-Session-Token": session.session_token,
          ...(accessToken && authMode === "backend" ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
      });
      if (response.status === 202) return; // not enough browsing data yet; ask again later
      if (!response.ok) {
        if (response.status === 403 || response.status === 404) markDecided(sessionId);
        return;
      }
      const data = (await response.json().catch(() => null)) as
        | { status?: string; offer?: { code?: string; percent_off?: number; expires_at?: string } }
        | null;
      markDecided(sessionId);
      if (data?.status === "offer" && data.offer?.code && data.offer.expires_at) {
        const next: CouponOffer = {
          code: data.offer.code,
          percent_off: Number(data.offer.percent_off ?? 0),
          expires_at: data.offer.expires_at,
        };
        storeOffer(next);
        setOffer(next);
        // Never interrupt a customer who is already checking out.
        if (!pathname.startsWith("/checkout")) setModalOpen(true);
      }
    } catch {
      // Network problem: try again on a later page.
    } finally {
      inFlightRef.current = false;
    }
  }, [accessToken, analyticsConsent, authMode, pathname, session]);

  useEffect(() => {
    const first = window.setTimeout(() => void askForOffer(), FIRST_ASK_DELAY_MS);
    const repeat = window.setInterval(() => void askForOffer(), MIN_ASK_INTERVAL_MS + 5000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(repeat);
    };
  }, [askForOffer]);

  const closeModal = useCallback(() => setModalOpen(false), []);
  const clearOffer = useCallback(() => {
    storeOffer(null);
    setOffer(null);
    setModalOpen(false);
  }, []);

  return (
    <OfferContext.Provider value={{ offer, modalOpen, closeModal, clearOffer }}>
      {children}
    </OfferContext.Provider>
  );
}

export function useOffer() {
  const ctx = useContext(OfferContext);
  if (!ctx) throw new Error("useOffer must be used within OfferProvider");
  return ctx;
}
