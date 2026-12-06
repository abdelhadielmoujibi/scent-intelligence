"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

export type TrackingEventType =
  | "PAGE_VIEW"
  | "PAGE_DURATION"
  | "PRODUCT_VIEW"
  | "CATEGORY_VIEW"
  | "SEARCH"
  | "ADD_TO_CART"
  | "REMOVE_FROM_CART"
  | "CHECKOUT_STARTED";

export type TrackingPageType =
  | "HOME"
  | "CATEGORY"
  | "PRODUCT"
  | "SEARCH"
  | "CART"
  | "CHECKOUT"
  | "ACCOUNT"
  | "OTHER";

export interface LocalTelemetryEvent {
  event_type: TrackingEventType;
  page_type: TrackingPageType;
  page_path: string;
  product?: number | null;
  duration_seconds?: number;
  created_at: string;
}

interface TrackingSessionState {
  id: number | null;
  session_token: string;
  visitor_type: string;
  started_at: string;
  backendConnected: boolean;
  analyticsConsent: true;
  ownerUserId?: number | string | null;
}

export type AnalyticsConsent = "unknown" | "granted" | "denied";

interface TelemetryDeliveryDiagnostics {
  attempts: number;
  delivered: number;
  errors: number;
  lastErrorCode: string | null;
  lastErrorAt: string | null;
}

interface TrackEventInput {
  event_type: TrackingEventType;
  page_type?: TrackingPageType;
  page_path?: string;
  product?: number | null;
  duration_seconds?: number;
}

interface TrackingContextValue {
  session: TrackingSessionState | null;
  recentEvents: LocalTelemetryEvent[];
  analyticsConsent: AnalyticsConsent;
  consentReady: boolean;
  deliveryDiagnostics: TelemetryDeliveryDiagnostics;
  setAnalyticsConsent: (choice: Exclude<AnalyticsConsent, "unknown">) => void;
  trackEvent: (input: TrackEventInput) => void;
  resolveVerifiedProductId: (slugOrId: string) => number | null;
  endSession: () => Promise<void>;
  markSessionPurchased: () => void;
}

const VISITOR_KEY = "abir_visitor_uuid_v1";
const SESSION_KEY = "abir_tracking_session_v1";
const EVENTS_KEY = "abir_tracking_events_v1";
const CONSENT_KEY = "abir_analytics_consent_v1";

function readStoredEvents(sessionToken: string): LocalTelemetryEvent[] {
  try {
    const raw = sessionStorage.getItem(EVENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as {
      sessionToken?: string;
      events?: LocalTelemetryEvent[];
    };
    if (parsed?.sessionToken === sessionToken && Array.isArray(parsed.events)) {
      return parsed.events;
    }
  } catch {
    // Ignore storage error
  }
  return [];
}

function writeStoredEvents(sessionToken: string, events: LocalTelemetryEvent[]) {
  try {
    sessionStorage.setItem(
      EVENTS_KEY,
      JSON.stringify({ sessionToken, events: events.slice(0, 40) })
    );
  } catch {
    // Ignore storage error
  }
}

function clearTrackingStorage(includeVisitor = true) {
  try {
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(EVENTS_KEY);
  } catch {
    // Analytics storage is optional.
  }
  if (includeVisitor) {
    try {
      localStorage.removeItem(VISITOR_KEY);
    } catch {
      // Analytics storage is optional.
    }
  }
}

// The events API rejects a closed, unknown, or consent-withdrawn session with a
// 400 whose error is keyed on `session_token`.
async function isClosedSessionResponse(response: Response): Promise<boolean> {
  if (response.status !== 400) return false;
  const body = (await response.clone().json().catch(() => null)) as { session_token?: unknown } | null;
  return Boolean(body && body.session_token);
}

const TrackingContext = createContext<TrackingContextValue | null>(null);

export function inferPageType(pathname: string): TrackingPageType {
  if (pathname === "/") return "HOME";
  if (pathname.startsWith("/gift-finder") || pathname.startsWith("/category")) return "CATEGORY";
  if (pathname.startsWith("/product/")) return "PRODUCT";
  if (pathname.startsWith("/search")) return "SEARCH";
  if (pathname.startsWith("/cart")) return "CART";
  if (pathname.startsWith("/checkout")) return "CHECKOUT";
  if (
    pathname.startsWith("/account") ||
    pathname.startsWith("/sign-in") ||
    pathname.startsWith("/sign-up")
  ) {
    return "ACCOUNT";
  }
  return "OTHER";
}

function sanitizePath(raw: string): string {
  const clean = (raw || "/").split("?")[0].split("#")[0].replace(/\/{2,}/g, "/");
  return clean.startsWith("/") ? clean.slice(0, 255) : `/${clean}`.slice(0, 255);
}

export function TrackingProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const { user, accessToken, authMode, isReady } = useAuth();
  const [session, setSession] = useState<TrackingSessionState | null>(null);
  const [recentEvents, setRecentEvents] = useState<LocalTelemetryEvent[]>([]);
  const [analyticsConsent, setAnalyticsConsentState] = useState<AnalyticsConsent>("unknown");
  const [consentReady, setConsentReady] = useState(false);
  const [routeActivation, setRouteActivation] = useState(0);
  const [deliveryDiagnostics, setDeliveryDiagnostics] = useState<TelemetryDeliveryDiagnostics>({
    attempts: 0,
    delivered: 0,
    errors: 0,
    lastErrorCode: null,
    lastErrorAt: null,
  });

  const sessionRef = useRef<TrackingSessionState | null>(null);
  const verifiedCatalogMapRef = useRef<Map<string, number>>(new Map());
  const lastTrackedRouteRef = useRef<{
    sessionToken: string;
    path: string;
    enterTime: number;
  } | null>(null);
  const purchasedRef = useRef<boolean>(false);
  const lastAuthUserIdRef = useRef<number | string | null>(null);
  const authIdentityInitializedRef = useRef(false);
  const sessionCreationRef = useRef<Promise<TrackingSessionState | null> | null>(null);
  const consentRef = useRef<AnalyticsConsent>("unknown");
  const restartingSessionRef = useRef(false);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    let storedChoice: AnalyticsConsent = "unknown";
    try {
      const saved = localStorage.getItem(CONSENT_KEY);
      if (saved === "granted" || saved === "denied") storedChoice = saved;
    } catch {
      // Ask again if the browser cannot persist the choice.
    }
    if (storedChoice !== "granted") clearTrackingStorage();
    consentRef.current = storedChoice;
    setAnalyticsConsentState(storedChoice);
    setConsentReady(true);
  }, []);

  // Resolve verified numeric backend Product IDs from GET /api/catalog/products
  useEffect(() => {
    let active = true;
    fetch("/api/catalog/products")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const rows = Array.isArray(data)
          ? data
          : Array.isArray(data?.results)
            ? data.results
            : [];
        const nextMap = new Map<string, number>();
        for (const row of rows as Array<{ id?: number; slug?: string; name?: string }>) {
          if (typeof row.id === "number") {
            if (row.slug) nextMap.set(row.slug.toLowerCase(), row.id);
            if (row.name) nextMap.set(row.name.toLowerCase(), row.id);
          }
        }
        verifiedCatalogMapRef.current = nextMap;
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const resolveVerifiedProductId = useCallback((slugOrId: string): number | null => {
    if (!slugOrId) return null;
    const hit = verifiedCatalogMapRef.current.get(slugOrId.toLowerCase());
    return typeof hit === "number" ? hit : null;
  }, []);

  const resolveProductFromPath = useCallback(
    (path: string): number | null => {
      if (!path.startsWith("/product/")) return null;
      const slug = path.replace(/^\/product\//, "").split("/")[0];
      return resolveVerifiedProductId(slug);
    },
    [resolveVerifiedProductId]
  );

  const createOrResumeSession = useCallback(
    async (forceNew = false): Promise<TrackingSessionState | null> => {
      if (!consentReady || analyticsConsent !== "granted" || !isReady) return null;
      if (forceNew && sessionCreationRef.current) await sessionCreationRef.current;
      else if (!forceNew && sessionCreationRef.current) return sessionCreationRef.current;

      const request = (async (): Promise<TrackingSessionState | null> => {
        try {
          let visitorId: string | null = null;
          try {
            visitorId = localStorage.getItem(VISITOR_KEY);
          } catch {
            // A fresh in-memory pseudonym is sufficient for this visit.
          }
          if (!visitorId) {
            visitorId = crypto.randomUUID();
            try {
              localStorage.setItem(VISITOR_KEY, visitorId);
            } catch {
              // Do not block shopping when storage is unavailable.
            }
          }

          if (forceNew) {
            clearTrackingStorage(false);
          } else {
            try {
              const existingRaw = sessionStorage.getItem(SESSION_KEY);
              if (existingRaw) {
                const parsed = JSON.parse(existingRaw) as TrackingSessionState;
                // A guest visit continues after the guest signs in or signs up, so the
                // browsing that led to a purchase keeps its purchase outcome. Another
                // account's visit is never resumed.
                const wasGuestVisit = parsed.ownerUserId == null || parsed.ownerUserId === "";
                const ownerMatches = wasGuestVisit || String(parsed.ownerUserId) === String(user?.id ?? "");
                if (parsed?.session_token && parsed.analyticsConsent === true && parsed.backendConnected && ownerMatches) {
                  return parsed;
                }
              }
            } catch {
              clearTrackingStorage(false);
            }
          }

          const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
          const res = await fetch("/api/tracking/sessions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(accessToken && authMode === "backend"
                ? { Authorization: `Bearer ${accessToken}` }
                : {}),
            },
            body: JSON.stringify({
              visitor_id: visitorId,
              traffic_type: "direct",
              timezone_name: tz,
              analytics_consent: true,
            }),
          });

          if (consentRef.current !== "granted") {
            if (res.ok) {
              const created = await res.json().catch(() => null) as { id?: number; session_token?: string } | null;
              if (created?.id && created.session_token) {
                void fetch(`/api/tracking/sessions/${created.id}/consent`, {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    ...(accessToken && authMode === "backend" ? { Authorization: `Bearer ${accessToken}` } : {}),
                  },
                  body: JSON.stringify({ session_token: created.session_token, analytics_consent: false }),
                }).catch(() => {});
              }
            }
            return null;
          }

          if (res.ok) {
            const data = (await res.json()) as {
              id: number;
              session_token: string;
              visitor_type: string;
              started_at: string;
            };
            const nextSession: TrackingSessionState = {
              id: data.id,
              session_token: data.session_token,
              visitor_type: data.visitor_type,
              started_at: data.started_at,
              backendConnected: true,
              analyticsConsent: true,
              ownerUserId: user?.id ?? null,
            };
            try {
              sessionStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
            } catch {
              // Keep the session in memory for this page view.
            }
            purchasedRef.current = false;
            return nextSession;
          }
        } catch {
          // Fall through to an in-memory preview session while the API is unavailable.
        }

        if (consentRef.current !== "granted") return null;
        const fallbackSession: TrackingSessionState = {
          id: null,
          session_token: `preview-${crypto.randomUUID()}`,
          visitor_type: "New_Visitor",
          started_at: new Date().toISOString(),
          backendConnected: false,
          analyticsConsent: true,
          ownerUserId: user?.id ?? null,
        };
        try {
          sessionStorage.setItem(SESSION_KEY, JSON.stringify(fallbackSession));
        } catch {
          // Keep the local session in memory for this page view.
        }
        purchasedRef.current = false;
        return fallbackSession;
      })();

      sessionCreationRef.current = request;
      try {
        return await request;
      } finally {
        if (sessionCreationRef.current === request) sessionCreationRef.current = null;
      }
    },
    [accessToken, analyticsConsent, authMode, consentReady, isReady, user?.id]
  );

  // Sessions begin only after optional analytics consent and auth state are known.
  useEffect(() => {
    if (!consentReady || analyticsConsent !== "granted" || !isReady) {
      sessionRef.current = null;
      setSession(null);
      setRecentEvents([]);
      lastTrackedRouteRef.current = null;
      return;
    }

    let active = true;
    const prevUserId = lastAuthUserIdRef.current;
    const currentUserId = user?.id ?? null;
    const identityChanged = authIdentityInitializedRef.current && String(prevUserId ?? "") !== String(currentUserId ?? "");
    authIdentityInitializedRef.current = true;
    lastAuthUserIdRef.current = currentUserId;
    // Start a new visit only when a signed-in account signs out or switches;
    // a guest signing in keeps the current visit.
    const forceReset = identityChanged && prevUserId != null;

    void createOrResumeSession(forceReset).then((next) => {
      if (!active || !next) return;
      sessionRef.current = next;
      setSession(next);
      setRecentEvents(forceReset ? [] : readStoredEvents(next.session_token));
      setDeliveryDiagnostics({ attempts: 0, delivered: 0, errors: 0, lastErrorCode: null, lastErrorAt: null });
    });

    return () => {
      active = false;
    };
  }, [analyticsConsent, consentReady, createOrResumeSession, isReady, user?.id]);

  const setAnalyticsConsent = useCallback((choice: Exclude<AnalyticsConsent, "unknown">) => {
    const currentSession = sessionRef.current;
    try {
      localStorage.setItem(CONSENT_KEY, choice);
    } catch {
      // The choice remains active for this page view if storage is unavailable.
    }
    consentRef.current = choice;
    setAnalyticsConsentState(choice);
    setConsentReady(true);

    if (choice === "denied") {
      sessionCreationRef.current = null;
      sessionRef.current = null;
      setSession(null);
      setRecentEvents([]);
      lastTrackedRouteRef.current = null;
      purchasedRef.current = false;
      clearTrackingStorage();
      if (currentSession?.backendConnected && currentSession.id) {
        void fetch(`/api/tracking/sessions/${currentSession.id}/consent`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(accessToken && authMode === "backend" ? { Authorization: `Bearer ${accessToken}` } : {}),
          },
          body: JSON.stringify({ session_token: currentSession.session_token, analytics_consent: false }),
        }).catch(() => {});
      }
    }
  }, [accessToken, authMode]);

  const reportDeliveryError = useCallback((currentSession: TrackingSessionState, code: "NETWORK" | "HTTP_4XX" | "HTTP_5XX") => {
    if (consentRef.current !== "granted" || sessionRef.current?.session_token !== currentSession.session_token) return;
    const occurredAt = new Date().toISOString();
    setDeliveryDiagnostics((current) => ({
      ...current,
      errors: current.errors + 1,
      lastErrorCode: code,
      lastErrorAt: occurredAt,
    }));
    if (!currentSession.backendConnected) return;
    void fetch("/api/tracking/delivery-errors", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(accessToken && authMode === "backend" ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify({ session_token: currentSession.session_token, error_code: code }),
      keepalive: true,
    }).catch(() => {});
  }, [accessToken, authMode]);

  // The backend closes idle sessions after the inactivity timeout. A tab that
  // resumes later still holds the old token, so replace it with a fresh visit.
  const restartClosedSession = useCallback((closed: TrackingSessionState) => {
    if (restartingSessionRef.current || sessionRef.current?.session_token !== closed.session_token) return;
    restartingSessionRef.current = true;
    clearTrackingStorage(false);
    lastTrackedRouteRef.current = null;
    void createOrResumeSession(true)
      .then((fresh) => {
        if (fresh && consentRef.current === "granted") {
          sessionRef.current = fresh;
          setSession(fresh);
          setRecentEvents([]);
        }
      })
      .finally(() => {
        restartingSessionRef.current = false;
      });
  }, [createOrResumeSession]);

  const trackEvent = useCallback(
    (input: TrackEventInput) => {
      if (consentRef.current !== "granted") return;
      const currentSession = sessionRef.current;
      const cleanPath = sanitizePath(input.page_path ?? pathname);
      const pageType = input.page_type ?? inferPageType(cleanPath);

      const entry: LocalTelemetryEvent = {
        event_type: input.event_type,
        page_type: pageType,
        page_path: cleanPath,
        product: typeof input.product === "number" ? input.product : null,
        duration_seconds: input.duration_seconds,
        created_at: new Date().toISOString(),
      };
      setRecentEvents((prev) => [entry, ...prev].slice(0, 40));

      if (!currentSession || !currentSession.backendConnected) return;

      const payload: Record<string, unknown> = {
        session_token: currentSession.session_token,
        event_type: input.event_type,
        page_type: pageType,
        page_path: cleanPath,
      };
      if (typeof input.product === "number") payload.product = input.product;
      if (typeof input.duration_seconds === "number") {
        payload.duration_seconds = Math.max(0, Math.round(input.duration_seconds));
      }

      setDeliveryDiagnostics((current) => ({ ...current, attempts: current.attempts + 1 }));
      fetch("/api/tracking/events", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(accessToken && authMode === "backend"
            ? { Authorization: `Bearer ${accessToken}` }
            : {}),
        },
        body: JSON.stringify(payload),
        keepalive: true,
      }).then(async (response) => {
        if (response.ok) {
          setDeliveryDiagnostics((current) => ({ ...current, delivered: current.delivered + 1 }));
          return;
        }
        if (await isClosedSessionResponse(response)) {
          restartClosedSession(currentSession);
          return;
        }
        reportDeliveryError(currentSession, response.status >= 500 ? "HTTP_5XX" : "HTTP_4XX");
      }).catch(() => reportDeliveryError(currentSession, "NETWORK"));
    },
    [accessToken, analyticsConsent, authMode, pathname, reportDeliveryError, restartClosedSession]
  );

  useEffect(() => {
    if (analyticsConsent === "granted" && session) writeStoredEvents(session.session_token, recentEvents);
  }, [analyticsConsent, recentEvents, session]);

  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      lastTrackedRouteRef.current = null;
      setRouteActivation((current) => current + 1);
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  // Send one PAGE_VIEW per route activation, including a bfcache restore.
  useEffect(() => {
    if (!session || consentRef.current !== "granted") return;

    const cleanPath = sanitizePath(pathname);

    if (purchasedRef.current) {
      if (cleanPath === "/checkout") return;
      purchasedRef.current = false;
      void createOrResumeSession(true).then((fresh) => {
        if (fresh) {
          sessionRef.current = fresh;
          setSession(fresh);
        }
      });
      return;
    }

    const prev = lastTrackedRouteRef.current;
    if (prev && prev.sessionToken === session.session_token && prev.path === cleanPath) {
      return;
    }

    if (prev && prev.sessionToken === session.session_token && prev.path !== cleanPath) {
      const elapsedSec = Math.max(1, Math.round((Date.now() - prev.enterTime) / 1000));
      const prevProduct = resolveProductFromPath(prev.path);
      trackEvent({
        event_type: "PAGE_DURATION",
        page_type: inferPageType(prev.path),
        page_path: prev.path,
        product: prevProduct,
        duration_seconds: elapsedSec,
      });
    }

    lastTrackedRouteRef.current = {
      sessionToken: session.session_token,
      path: cleanPath,
      enterTime: Date.now(),
    };

    const currentProduct = resolveProductFromPath(cleanPath);
    trackEvent({
      event_type: "PAGE_VIEW",
      page_type: inferPageType(cleanPath),
      page_path: cleanPath,
      product: currentProduct,
    });
  }, [analyticsConsent, pathname, routeActivation, session, createOrResumeSession, resolveProductFromPath, trackEvent]);

  // Flush PAGE_DURATION on unload / pagehide without prematurely closing session on refresh
  useEffect(() => {
    const handlePageHide = () => {
      const s = sessionRef.current;
      const current = lastTrackedRouteRef.current;
      if (consentRef.current !== "granted" || !s || !current || purchasedRef.current) return;

      const elapsedSec = Math.max(1, Math.round((Date.now() - current.enterTime) / 1000));
      const pageType = inferPageType(current.path);
      const productId = resolveProductFromPath(current.path);
      const entry: LocalTelemetryEvent = {
        event_type: "PAGE_DURATION",
        page_type: pageType,
        page_path: current.path,
        product: typeof productId === "number" ? productId : null,
        duration_seconds: elapsedSec,
        created_at: new Date().toISOString(),
      };
      const existing = readStoredEvents(s.session_token);
      writeStoredEvents(s.session_token, [entry, ...existing]);

      if (s.backendConnected) {
        const durationPayload: Record<string, unknown> = {
          session_token: s.session_token,
          event_type: "PAGE_DURATION",
          page_type: pageType,
          page_path: current.path,
          duration_seconds: elapsedSec,
        };
        if (typeof productId === "number") {
          durationPayload.product = productId;
        }

        setDeliveryDiagnostics((currentDiagnostics) => ({
          ...currentDiagnostics,
          attempts: currentDiagnostics.attempts + 1,
        }));
        fetch("/api/tracking/events", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(accessToken && authMode === "backend" ? { Authorization: `Bearer ${accessToken}` } : {}),
          },
          body: JSON.stringify(durationPayload),
          keepalive: true,
        }).then((response) => {
          if (response.ok) {
            setDeliveryDiagnostics((currentDiagnostics) => ({
              ...currentDiagnostics,
              delivered: currentDiagnostics.delivered + 1,
            }));
          } else {
            reportDeliveryError(s, response.status >= 500 ? "HTTP_5XX" : "HTTP_4XX");
          }
        }).catch(() => reportDeliveryError(s, "NETWORK"));
      }
      lastTrackedRouteRef.current = null;
    };

    window.addEventListener("pagehide", handlePageHide);
    return () => window.removeEventListener("pagehide", handlePageHide);
  }, [accessToken, analyticsConsent, authMode, reportDeliveryError, resolveProductFromPath]);

  const endSession = useCallback(async () => {
    if (consentRef.current !== "granted") return;
    const s = sessionRef.current;
    const current = lastTrackedRouteRef.current;
    if (current && s) {
      const elapsedSec = Math.max(1, Math.round((Date.now() - current.enterTime) / 1000));
      trackEvent({
        event_type: "PAGE_DURATION",
        page_type: inferPageType(current.path),
        page_path: current.path,
        product: resolveProductFromPath(current.path),
        duration_seconds: elapsedSec,
      });
    }

    if (s && s.backendConnected && s.id && !purchasedRef.current) {
      await fetch(`/api/tracking/sessions/${s.id}/end`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(accessToken && authMode === "backend"
            ? { Authorization: `Bearer ${accessToken}` }
            : {}),
        },
        body: JSON.stringify({ session_token: s.session_token }),
      }).catch(() => {});
    }

    clearTrackingStorage(false);
    lastTrackedRouteRef.current = null;
    setRecentEvents([]);
    const fresh = await createOrResumeSession(true);
    if (fresh) {
      sessionRef.current = fresh;
      setSession(fresh);
    }
  }, [accessToken, analyticsConsent, authMode, createOrResumeSession, resolveProductFromPath, trackEvent]);

  const markSessionPurchased = useCallback(() => {
    purchasedRef.current = true;
    try {
      sessionStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(EVENTS_KEY);
    } catch {
      // Keep checkout confirmation reliable when browser storage is disabled.
    }
    lastTrackedRouteRef.current = null;
  }, []);

  return (
    <TrackingContext.Provider
      value={{
        session,
        recentEvents,
        analyticsConsent,
        consentReady,
        deliveryDiagnostics,
        setAnalyticsConsent,
        trackEvent,
        resolveVerifiedProductId,
        endSession,
        markSessionPurchased,
      }}
    >
      {children}
    </TrackingContext.Provider>
  );
}

export function useTracking() {
  const ctx = useContext(TrackingContext);
  if (!ctx) throw new Error("useTracking must be used within TrackingProvider");
  return ctx;
}
