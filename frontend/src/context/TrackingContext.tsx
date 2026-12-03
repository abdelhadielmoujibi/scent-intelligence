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
  ownerUserId?: number | string | null;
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
  trackEvent: (input: TrackEventInput) => void;
  resolveVerifiedProductId: (slugOrId: string) => number | null;
  endSession: () => Promise<void>;
  markSessionPurchased: () => void;
}

const VISITOR_KEY = "abir_visitor_uuid_v1";
const SESSION_KEY = "abir_tracking_session_v1";
const EVENTS_KEY = "abir_tracking_events_v1";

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
  const { user, accessToken, authMode } = useAuth();
  const [session, setSession] = useState<TrackingSessionState | null>(null);
  const [recentEvents, setRecentEvents] = useState<LocalTelemetryEvent[]>([]);

  const sessionRef = useRef<TrackingSessionState | null>(null);
  const verifiedCatalogMapRef = useRef<Map<string, number>>(new Map());
  const lastTrackedRouteRef = useRef<{
    sessionToken: string;
    path: string;
    enterTime: number;
  } | null>(null);
  const purchasedRef = useRef<boolean>(false);
  const lastAuthUserIdRef = useRef<number | string | null>(null);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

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
    async (forceNew = false): Promise<TrackingSessionState> => {
      try {
        let visitorId = localStorage.getItem(VISITOR_KEY);
        if (!visitorId) {
          visitorId = crypto.randomUUID();
          localStorage.setItem(VISITOR_KEY, visitorId);
        }

        if (forceNew) {
          sessionStorage.removeItem(EVENTS_KEY);
        } else {
          const existingRaw = sessionStorage.getItem(SESSION_KEY);
          if (existingRaw) {
            const parsed = JSON.parse(existingRaw) as TrackingSessionState;
            if (parsed?.session_token) {
              return parsed;
            }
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
          }),
        });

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
            ownerUserId: user?.id ?? null,
          };
          sessionStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
          purchasedRef.current = false;
          return nextSession;
        }
      } catch {
        // Fall through to local preview session
      }

      const fallbackSession: TrackingSessionState = {
        id: null,
        session_token: `preview-${crypto.randomUUID()}`,
        visitor_type: "New_Visitor",
        started_at: new Date().toISOString(),
        backendConnected: false,
        ownerUserId: user?.id ?? null,
      };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(fallbackSession));
      purchasedRef.current = false;
      return fallbackSession;
    },
    [accessToken, authMode, user]
  );

  // Initialize session on mount & reset cleanly only on account sign-out / account switch
  useEffect(() => {
    let active = true;
    const prevUserId = lastAuthUserIdRef.current;
    const currentUserId = user?.id ?? null;
    lastAuthUserIdRef.current = currentUserId;

    const currentSessionOwner = sessionRef.current?.ownerUserId ?? null;
    const signedOutOwnedSession =
      currentSessionOwner !== null && currentUserId === null;
    const switchedUser =
      prevUserId !== null &&
      currentUserId !== null &&
      String(prevUserId) !== String(currentUserId);

    const forceReset = signedOutOwnedSession || switchedUser;

    void createOrResumeSession(forceReset).then((next) => {
      if (!active) return;
      setSession(next);
      setRecentEvents(forceReset ? [] : readStoredEvents(next.session_token));
    });

    return () => {
      active = false;
    };
  }, [createOrResumeSession, user?.id]);

  const trackEvent = useCallback(
    (input: TrackEventInput) => {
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
      setRecentEvents((prev) => {
        const nextList = [entry, ...prev].slice(0, 40);
        if (currentSession) {
          writeStoredEvents(currentSession.session_token, nextList);
        }
        return nextList;
      });

      if (!currentSession || !currentSession.backendConnected) return;

      // Never send BounceRates, ExitRates, PageValues, or PURCHASE_COMPLETED from the client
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
      })
        .then((res) => {
          if (res.status === 400 || res.status === 403 || res.status === 404) {
            return res.json().catch(() => null).then((err) => {
              const text = JSON.stringify(err || "").toLowerCase();
              if (text.includes("closed") || text.includes("unknown session")) {
                sessionStorage.removeItem(SESSION_KEY);
              }
            });
          }
        })
        .catch(() => {});
    },
    [accessToken, authMode, pathname]
  );

  // Send strictly one PAGE_VIEW per route activation, and PAGE_DURATION when leaving the previous route
  useEffect(() => {
    if (!session) return;

    const cleanPath = sanitizePath(pathname);

    if (purchasedRef.current) {
      if (cleanPath === "/checkout") return;
      purchasedRef.current = false;
      void createOrResumeSession(true).then((fresh) => {
        setSession(fresh);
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
  }, [pathname, session, createOrResumeSession, resolveProductFromPath, trackEvent]);

  // Flush PAGE_DURATION on unload / pagehide without prematurely closing session on refresh
  useEffect(() => {
    const handlePageHide = () => {
      const s = sessionRef.current;
      const current = lastTrackedRouteRef.current;
      if (!s || !current || purchasedRef.current) return;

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

        navigator.sendBeacon?.(
          "/api/tracking/events",
          new Blob([JSON.stringify(durationPayload)], { type: "application/json" })
        );
      }
      lastTrackedRouteRef.current = null;
    };

    window.addEventListener("pagehide", handlePageHide);
    return () => window.removeEventListener("pagehide", handlePageHide);
  }, [resolveProductFromPath]);

  const endSession = useCallback(async () => {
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

    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(EVENTS_KEY);
    lastTrackedRouteRef.current = null;
    setRecentEvents([]);
    const fresh = await createOrResumeSession(true);
    setSession(fresh);
  }, [accessToken, authMode, createOrResumeSession, resolveProductFromPath, trackEvent]);

  const markSessionPurchased = useCallback(() => {
    purchasedRef.current = true;
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(EVENTS_KEY);
    lastTrackedRouteRef.current = null;
  }, []);

  return (
    <TrackingContext.Provider
      value={{
        session,
        recentEvents,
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
