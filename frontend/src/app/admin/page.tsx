"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BarChart3,
  Brain,
  CheckCircle2,
  Cpu,
  Lock,
  Package,
  Plus,
  RefreshCw,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import { AbirHeader } from "@/components/AbirHeader";
import { AbirFooter } from "@/components/AbirFooter";
import { AbirOverlays } from "@/components/AbirOverlays";
import { useAuth } from "@/context/AuthContext";
import { OrderRecord, useCart } from "@/context/CartContext";
import { useTracking } from "@/context/TrackingContext";
import { ABIR_PRODUCTS } from "@/data/abirCatalog";

type AdminTab = "catalog" | "orders" | "ml";

interface ApiCategory {
  id: number;
  name: string;
  slug: string;
  description: string;
  is_active: boolean;
}

interface ApiProduct {
  id: number;
  category: number;
  category_name?: string;
  brand: string;
  name: string;
  slug: string;
  description: string;
  price: string | number;
  original_price?: string | number | null;
  volume_ml: number;
  gender: "MEN" | "WOMEN" | "UNISEX";
  fragrance_family?: string;
  concentration?: string;
  stock: number;
  is_active: boolean;
}

interface ApiSession {
  id: number;
  user?: number | null;
  visitor_type: string;
  browser?: string;
  operating_system?: string;
  traffic_type?: string;
  region?: string;
  revenue?: boolean | null;
  predicted_purchase?: boolean | null;
  purchase_probability?: number | null;
  model_version?: string | null;
  started_at: string;
  ended_at?: string | null;
}

interface ApiPredictionRow {
  id: number;
  user: number | string | null;
  started_at: string;
  ended_at: string | null;
  revenue: boolean | null;
  predicted_purchase: boolean | null;
  purchase_probability: number | null;
  model_version: string | null;
  suggested_strategy?: {
    code: string;
    label: string;
    detail: string;
  };
}

interface ApiModelMetrics {
  model?: {
    available: boolean;
    version: string | null;
    model_type: string | null;
    feature_names: string[];
    training_metrics: {
      accuracy: number;
      precision: number;
      recall: number;
      f1: number;
      specificity: number;
      log_loss: number;
      threshold: number;
      validation_log_loss: number;
      test_sessions: number;
      test_purchase_rate: number;
      confusion_matrix: Record<string, number>;
    };
    max_depth?: number;
    n_estimators?: number;
    decision_threshold?: number;
    input_contract_notes?: string[];
    error?: string;
  };
  sessions_total?: number;
  sessions_with_known_outcome: number;
  sessions_with_prediction?: number;
  sessions_with_prediction_and_outcome: number;
  accuracy: number | null;
  precision?: number | null;
  recall?: number | null;
  f1?: number | null;
  specificity?: number | null;
  mean_purchase_probability: number | null;
  confusion_matrix?: Record<string, number>;
  store_evaluation?: {
    model_version: string | null;
    sample_size: number;
    brier_score: number | null;
    expected_calibration_error: number | null;
    calibration_bins: Array<{ lower_bound: number; upper_bound: number; sample_size: number; mean_probability: number | null; observed_rate: number | null }>;
    threshold_metrics: Array<{
      threshold: number;
      sample_size: number;
      precision: number | null;
      recall: number | null;
      f1: number | null;
      specificity: number | null;
      is_deployed_threshold: boolean;
    }>;
    completed_sessions: number;
    prediction_coverage: number | null;
    prediction_coverage_count: number;
    known_outcome_coverage: number | null;
    outcome_purchase_rate: number | null;
    rolling_30_day: Record<string, {
      completed_sessions: number;
      predictions: number;
      mean_purchase_probability: number | null;
      known_outcomes: number;
      observed_purchase_rate: number | null;
    }>;
    mean_score_shift: number | null;
    observed_purchase_rate_shift: number | null;
    drift_note: string;
  };
  telemetry_coverage?: {
    consented_sessions: number;
    completed_sessions: number;
    sessions_with_page_view: number;
    sessions_with_page_duration: number;
    completed_without_page_view: number;
    completed_with_page_view_without_duration: number;
    event_counts: Record<string, number>;
    delivery_errors: number;
    sessions_with_last_delivery_error_by_code: Record<string, number>;
    historical_exit_page_views: Record<string, number>;
    minimum_bounce_sessions: number;
    minimum_exit_page_views: number;
    readiness_note: string;
  };
}

interface SessionFeatureContract {
  feature_contract_version: string;
  features: Record<string, string | number | boolean | null>;
  unavailable_features?: Record<string, string>;
  prediction_readiness?: {
    ready: boolean;
    state: string;
    detail: string;
    missing_features: string[];
    reasons?: Record<string, string>;
  };
  observed_outcome?: boolean | null;
  prediction?: {
    class: boolean | null;
    probability: number | null;
    model_version: string | null;
  };
}

// Must match backend Order.Status choices.
const ORDER_STATUSES: OrderRecord["status"][] = [
  "PENDING",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function AdminDashboardPage() {
  const { user, accessToken, authMode, isReady } = useAuth();
  const { previewOrders } = useCart();
  const {
    session: currentSession,
    recentEvents,
    endSession,
    analyticsConsent,
    deliveryDiagnostics,
  } = useTracking();

  const [activeTab, setActiveTab] = useState<AdminTab>("ml");
  const [backendStatus, setBackendStatus] = useState<"checking" | "online" | "offline">("checking");
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Catalog state
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [products, setProducts] = useState<ApiProduct[]>([]);
  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");

  const [prodName, setProdName] = useState("");
  const [prodCategory, setProdCategory] = useState<string>("");
  const [prodBrand, setProdBrand] = useState("ABIR");
  const [prodPrice, setProdPrice] = useState("195.00");
  const [prodOrigPrice, setProdOrigPrice] = useState("");
  const [prodVolume, setProdVolume] = useState("100");
  const [prodGender, setProdGender] = useState<"WOMEN" | "MEN" | "UNISEX">("UNISEX");
  const [prodFamily, setProdFamily] = useState("Woody Amber");
  const [prodConc, setProdConc] = useState("Eau de Parfum");
  const [prodStock, setProdStock] = useState("25");
  const [prodDesc, setProdDesc] = useState("");

  // Orders state
  const [orders, setOrders] = useState<OrderRecord[]>([]);

  // ML & Sessions state
  const [metrics, setMetrics] = useState<ApiModelMetrics | null>(null);
  const [predictions, setPredictions] = useState<ApiPredictionRow[]>([]);
  const [sessions, setSessions] = useState<ApiSession[]>([]);
  const [sessionCount, setSessionCount] = useState(0);
  const [sessionPage, setSessionPage] = useState(1);
  const [sessionHasNext, setSessionHasNext] = useState(false);
  const [sessionSearchInput, setSessionSearchInput] = useState("");
  const [sessionQuery, setSessionQuery] = useState("");
  const [sessionStatus, setSessionStatus] = useState("");
  const [sessionVisitorType, setSessionVisitorType] = useState("");
  const [sessionOutcome, setSessionOutcome] = useState("");
  const [selectedFeatures, setSelectedFeatures] = useState<{
    sessionId: number;
    data: SessionFeatureContract;
  } | null>(null);
  const [sessionReadiness, setSessionReadiness] = useState<Record<number, NonNullable<SessionFeatureContract["prediction_readiness"]>>>({});

  const authHeaders = useCallback((): HeadersInit => {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }
    return headers;
  }, [accessToken]);

  const fetchAllData = useCallback(async () => {
    let anyOnline = false;
    const headers: HeadersInit = accessToken
      ? { Authorization: `Bearer ${accessToken}` }
      : {};

    const sessionParams = new URLSearchParams({ page: String(sessionPage) });
    if (sessionQuery) sessionParams.set("q", sessionQuery);
    if (sessionStatus) sessionParams.set("status", sessionStatus);
    if (sessionVisitorType) sessionParams.set("visitor_type", sessionVisitorType);
    if (sessionOutcome) sessionParams.set("outcome", sessionOutcome);

    const [catRes, prodRes, ordRes, metRes, predRes, sessRes] = await Promise.allSettled([
      fetch("/api/catalog/categories"),
      fetch("/api/catalog/products"),
      accessToken ? fetch("/api/orders", { headers }) : Promise.resolve(null),
      accessToken ? fetch("/api/predictions/admin/model-metrics", { headers }) : Promise.resolve(null),
      accessToken ? fetch("/api/predictions/admin/predictions", { headers }) : Promise.resolve(null),
      accessToken ? fetch(`/api/tracking/sessions?${sessionParams.toString()}`, { headers }) : Promise.resolve(null),
    ]);

    if (catRes.status === "fulfilled" && catRes.value.ok) {
      anyOnline = true;
      const d = await catRes.value.json().catch(() => []);
      const list = Array.isArray(d) ? d : Array.isArray(d?.results) ? d.results : [];
      setCategories(list);
      if (list.length > 0) {
        setProdCategory((prev) => prev || String(list[0].id));
      }
    }

    if (prodRes.status === "fulfilled" && prodRes.value.ok) {
      anyOnline = true;
      const d = await prodRes.value.json().catch(() => []);
      const list = Array.isArray(d) ? d : Array.isArray(d?.results) ? d.results : [];
      setProducts(list);
    }

    if (ordRes.status === "fulfilled" && ordRes.value && ordRes.value.ok) {
      anyOnline = true;
      const d = await ordRes.value.json().catch(() => []);
      const list = Array.isArray(d) ? d : Array.isArray(d?.results) ? d.results : [];
      setOrders(list);
    }

    if (metRes.status === "fulfilled" && metRes.value && metRes.value.ok) {
      anyOnline = true;
      const d = (await metRes.value.json().catch(() => null)) as ApiModelMetrics | null;
      if (d) setMetrics(d);
    }

    if (predRes.status === "fulfilled" && predRes.value && predRes.value.ok) {
      anyOnline = true;
      const d = await predRes.value.json().catch(() => []);
      const list = Array.isArray(d) ? d : Array.isArray(d?.results) ? d.results : [];
      setPredictions(list);
    }

    if (sessRes.status === "fulfilled" && sessRes.value && sessRes.value.ok) {
      anyOnline = true;
      const d = await sessRes.value.json().catch(() => []);
      const list = Array.isArray(d) ? d : Array.isArray(d?.results) ? d.results : [];
      setSessions(list);
      setSessionCount(typeof d?.count === "number" ? d.count : list.length);
      setSessionHasNext(Boolean(d?.next));
    }

    setBackendStatus(anyOnline ? "online" : "offline");
  }, [accessToken, sessionOutcome, sessionPage, sessionQuery, sessionStatus, sessionVisitorType]);

  useEffect(() => {
    let active = true;
    const raf = window.requestAnimationFrame(() => {
      if (active) {
        void fetchAllData();
      }
    });
    return () => {
      active = false;
      window.cancelAnimationFrame(raf);
    };
  }, [fetchAllData]);

  useEffect(() => {
    if (activeTab !== "ml" || !accessToken) return;

    let cancelled = false;
    const refreshModelMetrics = async () => {
      try {
        const res = await fetch("/api/predictions/admin/model-metrics", {
          headers: { Authorization: `Bearer ${accessToken}` },
          cache: "no-store",
        });
        if (res.ok && !cancelled) {
          const data = (await res.json()) as ApiModelMetrics;
          setMetrics(data);
        }
      } catch {
        // Keep the last known accuracy visible when a refresh temporarily fails.
      }
    };

    void refreshModelMetrics();
    const intervalId = window.setInterval(() => void refreshModelMetrics(), 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [accessToken, activeTab]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    setBannerMsg(null);
    setErrorMsg(null);
    await fetchAllData();
    setRefreshing(false);
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerMsg(null);
    setErrorMsg(null);
    if (!catName.trim()) return;

    const res = await fetch("/api/catalog/categories", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        name: catName.trim(),
        slug: slugify(catName),
        description: catDesc.trim(),
        is_active: true,
      }),
    });

    if (res.ok) {
      setCatName("");
      setCatDesc("");
      setBannerMsg("Category created in Django catalog.");
      await fetchAllData();
    } else {
      const err = await res.json().catch(() => ({}));
      setErrorMsg(err?.detail || "Category creation failed (Admin JWT and running Django backend required).");
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerMsg(null);
    setErrorMsg(null);
    if (!prodName.trim()) return;

    const payload = {
      category: Number(prodCategory || 1),
      brand: prodBrand.trim() || "ABIR",
      name: prodName.trim(),
      slug: slugify(prodName),
      description: prodDesc.trim() || `${prodName.trim()} by House of ABIR`,
      price: Number(prodPrice || 150).toFixed(2),
      original_price: prodOrigPrice ? Number(prodOrigPrice).toFixed(2) : null,
      volume_ml: Number(prodVolume || 100),
      gender: prodGender,
      fragrance_family: prodFamily.trim(),
      concentration: prodConc.trim(),
      stock: Number(prodStock || 0),
      is_active: true,
    };

    const res = await fetch("/api/catalog/products", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      setProdName("");
      setProdDesc("");
      setBannerMsg("Product published to backend catalog.");
      await fetchAllData();
    } else {
      const err = await res.json().catch(() => ({}));
      setErrorMsg(
        typeof err?.detail === "string"
          ? err.detail
          : "Product creation failed (Admin JWT and running Django backend required)."
      );
    }
  };

  const handlePatchProductStock = async (product: ApiProduct, delta: number) => {
    setBannerMsg(null);
    setErrorMsg(null);
    const nextStock = Math.max(0, product.stock + delta);
    const res = await fetch(`/api/catalog/products/${product.id}`, {
      method: "PATCH",
      headers: authHeaders(),
      body: JSON.stringify({ stock: nextStock }),
    });
    if (res.ok) {
      setBannerMsg(`Updated stock for ${product.name} to ${nextStock}.`);
      await fetchAllData();
    } else {
      const err = await res.json().catch(() => ({}));
      setErrorMsg(err?.detail || "Unable to update product stock.");
    }
  };

  const handleUpdateOrderStatus = async (orderId: number | string, status: OrderRecord["status"]) => {
    setBannerMsg(null);
    setErrorMsg(null);
    const res = await fetch(`/api/orders/admin/${orderId}/status`, {
      method: "PATCH",
      headers: authHeaders(),
      body: JSON.stringify({ status }),
    });

    if (res.ok) {
      setBannerMsg(`Order #${orderId} updated to ${status}.`);
      await fetchAllData();
    } else {
      const err = await res.json().catch(() => ({}));
      setErrorMsg(
        err?.detail ||
          err?.status?.[0] ||
          `Unable to change order #${orderId} to ${status}.`
      );
    }
  };

  const handleInspectFeatures = async (sessionId: number) => {
    setBannerMsg(null);
    setErrorMsg(null);
    const headers: Record<string, string> = {};
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

    const res = await fetch(`/api/tracking/sessions/${sessionId}/features`, { headers });
    if (res.ok) {
      const data = (await res.json()) as SessionFeatureContract;
      setSelectedFeatures({ sessionId, data });
      if (data.prediction_readiness) {
        setSessionReadiness((current) => ({ ...current, [sessionId]: data.prediction_readiness! }));
      }
    } else {
      const err = await res.json().catch(() => ({}));
      setErrorMsg(err?.detail || `Failed to load session feature vector for session #${sessionId}.`);
    }
  };

  const handleRunPrediction = async (sessionId: number) => {
    setBannerMsg(null);
    setErrorMsg(null);
    const res = await fetch(`/api/predictions/sessions/${sessionId}/predict`, {
      method: "POST",
      headers: authHeaders(),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setBannerMsg(`Prediction computed for session #${sessionId}.`);
      setSessionReadiness((current) => ({ ...current, [sessionId]: { ready: false, state: "PREDICTED", detail: "Prediction is stored. Inspect again to refresh readiness.", missing_features: [] } }));
      await fetchAllData();
    } else {
      if (data?.readiness) setSessionReadiness((current) => ({ ...current, [sessionId]: data.readiness }));
      if (data?.code === "OUTCOME_ALREADY_RECORDED") {
        setSessionReadiness((current) => ({ ...current, [sessionId]: { ready: false, state: data.code, detail: data.detail, missing_features: [] } }));
        setBannerMsg(data.detail || "The purchase outcome is already recorded.");
      } else if (["WAITING_FOR_HISTORY", "WAITING_FOR_SESSION_DATA", "INCOMPLETE_SESSION_DATA"].includes(data?.code)) {
        setBannerMsg(data.detail || "Prediction is waiting for session data.");
      } else {
        setErrorMsg(data?.detail || `Backend responded ${res.status} for session #${sessionId} prediction.`);
      }
    }
  };

  const isAdminUser = user?.role === "ADMIN";
  const effectiveOrders: OrderRecord[] = orders.length > 0 ? orders : previewOrders;
  const evaluatedPredictions = metrics?.sessions_with_prediction_and_outcome ?? 0;
  const correctPredictions =
    (metrics?.confusion_matrix?.true_positive ?? 0) +
    (metrics?.confusion_matrix?.true_negative ?? 0);
  const accuracyRingValue = Math.max(0, Math.min(1, metrics?.accuracy ?? 0));
  const accuracyRingCircumference = 2 * Math.PI * 42;

  return (
    <div className="min-h-screen bg-white text-[#1D1D1D]">
      <AbirHeader />

      <div className="max-w-[1440px] mx-auto px-6 sm:px-12 py-4 text-[11px] uppercase tracking-[0.14em] text-[#767676] flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Link href="/" className="hover:text-black">
            The Holiday Selection
          </Link>
          <span>/</span>
          <Link href="/account" className="hover:text-black">
            My Account
          </Link>
          <span>/</span>
          <span className="text-black font-medium">Admin &amp; ML Studio</span>
        </div>

        <span className="px-2.5 py-1 border border-[#E5E5E5] bg-[#FAFAFA] text-[10px] tracking-[0.16em] text-[#4A4A4A]">
          {backendStatus === "online"
            ? "Django API Connected"
            : backendStatus === "offline"
              ? "Preview Inspector (Backend Offline)"
              : "Checking API..."}
        </span>
      </div>

      <main className="max-w-[1440px] mx-auto px-6 sm:px-12 py-8 pb-24 space-y-10">
        {/* Header Bar */}
        <div className="border-b border-[#E5E5E5] pb-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2">
            <div className="text-[11px] uppercase tracking-[0.22em] text-[#767676]">
              House of ABIR · Store Operations &amp; Purchase Intent
            </div>
            <h1 className="text-3xl sm:text-4xl font-light uppercase tracking-[0.12em]">
              ADMINISTRATION &amp; ML CONSOLE
            </h1>
            <p className="text-xs text-[#666666] max-w-2xl leading-relaxed">
              Manage fragrance catalog inventory, advance order fulfillment statuses, inspect the 11 model input features for each session, and monitor purchase prediction metrics.
            </p>
          </div>

          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-5 py-3 border border-black text-[11px] uppercase tracking-[0.18em] font-semibold hover:bg-black hover:text-white transition self-start"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span>Sync Data</span>
          </button>
        </div>

        {/* Access Notice */}
        {isReady && (!user || !isAdminUser) && (
          <div className="border border-[#1D1D1D] bg-[#FAFAFA] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] font-semibold">
                <Lock className="w-4 h-4" />
                <span>
                  {!user
                    ? "Sign in with an ADMIN account for write operations"
                    : `Signed in as ${user.role} (${user.email}) — Admin role required for Django write endpoints`}
                </span>
              </div>
              <p className="text-xs text-[#555555]">
                In preview mode you can still inspect the full Admin UI, live browser telemetry buffer, and payload structure. Live mutations require an <code className="bg-white px-1 border border-[#E5E5E5]">ADMIN</code> JWT.
              </p>
            </div>
            {!user && (
              <Link
                href="/sign-in"
                className="px-6 py-3 bg-black text-white text-[10px] uppercase tracking-[0.18em] font-semibold hover:bg-[#222222] transition shrink-0"
              >
                Admin Sign In
              </Link>
            )}
          </div>
        )}

        {bannerMsg && (
          <div className="border border-black bg-[#FAFAFA] px-5 py-3.5 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-black shrink-0" />
            <span>{bannerMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="border border-red-300 bg-red-50 px-5 py-3.5 text-xs text-red-900">
            {errorMsg}
          </div>
        )}

        {/* Section Navigation */}
        <div className="flex flex-wrap gap-3 border-b border-[#E5E5E5] pb-4">
          <button
            type="button"
            onClick={() => setActiveTab("ml")}
            className={`px-6 py-3 text-[11px] uppercase tracking-[0.18em] font-semibold border transition inline-flex items-center gap-2 ${
              activeTab === "ml"
                ? "bg-black text-white border-black"
                : "bg-white text-[#4A4A4A] border-[#D4D4D4] hover:border-black"
            }`}
          >
            <Brain className="w-4 h-4" />
            <span>ML Intelligence &amp; Sessions</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("catalog")}
            className={`px-6 py-3 text-[11px] uppercase tracking-[0.18em] font-semibold border transition inline-flex items-center gap-2 ${
              activeTab === "catalog"
                ? "bg-black text-white border-black"
                : "bg-white text-[#4A4A4A] border-[#D4D4D4] hover:border-black"
            }`}
          >
            <Package className="w-4 h-4" />
            <span>Catalog &amp; Stock</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("orders")}
            className={`px-6 py-3 text-[11px] uppercase tracking-[0.18em] font-semibold border transition inline-flex items-center gap-2 ${
              activeTab === "orders"
                ? "bg-black text-white border-black"
                : "bg-white text-[#4A4A4A] border-[#D4D4D4] hover:border-black"
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Orders Fulfillment ({effectiveOrders.length})</span>
          </button>
        </div>

        {/* TAB 1: ML INTELLIGENCE & SESSION FEATURES */}
        {activeTab === "ml" && (
          <div className="space-y-10">
            <div className="border border-[#E5E5E5] p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFEFEF] pb-4">
                <div>
                  <h2 className="text-xs uppercase tracking-[0.2em] font-semibold">Purchase Intent Model</h2>
                  <p className="text-[11px] text-[#767676] mt-1">Live artifact status and held-out training benchmark</p>
                </div>
                <span className={`px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] border ${metrics?.model?.available ? "border-[#9BB7A4] text-[#315A3C] bg-[#F4F8F4]" : "border-[#D4D4D4] text-[#767676]"}`}>
                  {metrics?.model?.available ? "Artifact loaded · compatible contract" : "Artifact unavailable"}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                <div><div className="text-[10px] uppercase tracking-[0.15em] text-[#767676]">Model version</div><div className="font-mono mt-1">{metrics?.model?.version || "—"}</div></div>
                <div><div className="text-[10px] uppercase tracking-[0.15em] text-[#767676]">Model family</div><div className="mt-1">{metrics?.model?.model_type || "—"}</div></div>
                <div><div className="text-[10px] uppercase tracking-[0.15em] text-[#767676]">Input features</div><div className="mt-1">{metrics?.model?.feature_names?.length ?? "—"} required</div></div>
                <div><div className="text-[10px] uppercase tracking-[0.15em] text-[#767676]">Tree depth / count</div><div className="mt-1">{metrics?.model?.max_depth ?? "—"} / {metrics?.model?.n_estimators ?? "—"}</div></div>
                <div><div className="text-[10px] uppercase tracking-[0.15em] text-[#767676]">Test accuracy / F1</div><div className="mt-1">{metrics?.model?.training_metrics?.accuracy != null ? `${(metrics.model.training_metrics.accuracy * 100).toFixed(1)}%` : "—"} / {metrics?.model?.training_metrics?.f1 != null ? `${(metrics.model.training_metrics.f1 * 100).toFixed(1)}%` : "—"}</div></div>
                <div><div className="text-[10px] uppercase tracking-[0.15em] text-[#767676]">Test rows / purchase rate</div><div className="mt-1">{metrics?.model?.training_metrics?.test_sessions ?? "—"} / {metrics?.model?.training_metrics?.test_purchase_rate != null ? `${(metrics.model.training_metrics.test_purchase_rate * 100).toFixed(1)}%` : "—"}</div></div>
              </div>
              {metrics?.model?.feature_names?.length ? <div className="flex flex-wrap gap-1.5">{metrics.model.feature_names.map((name) => <span key={name} className="border border-[#E5E5E5] bg-[#FAFAFA] px-2 py-1 text-[10px] font-mono">{name}</span>)}</div> : null}
              <div className="text-[11px] text-[#767676]">
                Stored held-out benchmark metrics are shown above; live performance below uses only sessions with observed outcomes.
              </div>
              {metrics?.model?.decision_threshold != null && <div className="text-[11px] text-[#555555]">Purchase intent cutoff: {(metrics.model.decision_threshold * 100).toFixed(1)}% (configured for this artifact)</div>}
              {metrics?.model?.input_contract_notes?.map((note) => <div key={note} className="text-[11px] text-[#8A5B24]">• {note}</div>)}
              {metrics?.model?.training_metrics && <div className="flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-[#555555] pt-1">
                {([ ["Precision", "precision"], ["Recall", "recall"], ["Specificity", "specificity"], ["Log loss", "log_loss"] ] as const).map(([label, key]) => {
                  const value = metrics.model?.training_metrics?.[key];
                  return <span key={key}>Artifact {label}: {value != null ? (key === "log_loss" ? value.toFixed(3) : `${(value * 100).toFixed(1)}%`) : "—"}</span>;
                })}
              </div>}
              {metrics?.model?.training_metrics?.confusion_matrix && <div className="flex flex-wrap gap-4 text-[10px] text-[#555555]">{Object.entries(metrics.model.training_metrics.confusion_matrix).map(([label, count]) => <span key={label}>Test {label.replaceAll("_", " ")}: <strong>{count}</strong></span>)}</div>}
              {metrics?.model?.error && <div className="text-xs text-[#8A3B32]">{metrics.model.error}</div>}
            </div>

            {/* KPI Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="border border-[#E5E5E5] bg-[#FAFAFA] p-6 space-y-2">
                <div className="text-[10px] uppercase tracking-[0.2em] text-[#767676]">Tracked Sessions</div>
                <div className="text-3xl font-light tabular-nums">{metrics?.sessions_total ?? sessions.length}</div>
              </div>
              <div className="border border-[#E5E5E5] bg-[#FAFAFA] p-6 space-y-2">
                <div className="text-[10px] uppercase tracking-[0.2em] text-[#767676]">Stored Predictions</div>
                <div className="text-3xl font-light tabular-nums">{metrics?.sessions_with_prediction ?? predictions.length}</div>
              </div>
              <div className="border border-[#E5E5E5] bg-[#FAFAFA] p-6 space-y-2">
                <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-[#767676]">
                  <span>Known Outcome Sessions</span>
                  <Activity className="w-4 h-4 text-black" />
                </div>
                <div className="text-3xl font-light tabular-nums">
                  {metrics?.sessions_with_known_outcome ?? 0}
                </div>
              </div>

              <div className="border border-[#E5E5E5] bg-[#FAFAFA] p-6 space-y-2">
                <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-[#767676]">
                  <span>Evaluated Predictions</span>
                  <Cpu className="w-4 h-4 text-black" />
                </div>
                <div className="text-3xl font-light tabular-nums">
                  {metrics?.sessions_with_prediction_and_outcome ?? 0}
                </div>
              </div>

              <div className="border border-[#E5E5E5] bg-[#FAFAFA] p-6 space-y-2">
                <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-[#767676]">
                  <span>Model Accuracy</span>
                  <BarChart3 className="w-4 h-4 text-black" />
                </div>
                <div className="flex items-center gap-3">
                  <svg className="h-24 w-24 shrink-0" viewBox="0 0 100 100" role="img" aria-label={metrics?.accuracy != null ? `Model accuracy ${(metrics.accuracy * 100).toFixed(1)} percent` : "Model accuracy waiting for confirmed outcomes"}>
                    <circle cx="50" cy="50" r="42" fill="none" stroke="#E4E9EE" strokeWidth="8" />
                    {evaluatedPredictions > 0 && (
                      <circle
                        cx="50"
                        cy="50"
                        r="42"
                        fill="none"
                        stroke="#D58C85"
                        strokeWidth="8"
                        strokeDasharray={`${(1 - accuracyRingValue) * accuracyRingCircumference} ${accuracyRingCircumference}`}
                        strokeDashoffset={`${-accuracyRingValue * accuracyRingCircumference}`}
                        transform="rotate(-90 50 50)"
                      />
                    )}
                    <circle
                      cx="50"
                      cy="50"
                      r="42"
                      fill="none"
                      stroke="#187A68"
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray={`${accuracyRingValue * accuracyRingCircumference} ${accuracyRingCircumference}`}
                      transform="rotate(-90 50 50)"
                    />
                    <text x="50" y="54" textAnchor="middle" className="fill-[#1D1D1D] text-[15px] font-semibold">
                      {metrics?.accuracy != null ? `${(metrics.accuracy * 100).toFixed(1)}%` : "—"}
                    </text>
                  </svg>
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-[0.12em] text-[#767676]">Correct predictions</div>
                    <div className="mt-1 text-xl tabular-nums">{evaluatedPredictions ? `${correctPredictions} / ${evaluatedPredictions}` : "—"}</div>
                    {evaluatedPredictions > 0 && <div className="text-[10px] text-[#767676]">Incorrect: {evaluatedPredictions - correctPredictions}</div>}
                    <p className="mt-1 text-[10px] leading-relaxed text-[#767676]">
                      {evaluatedPredictions ? "Matching recorded outcomes." : "Waiting for recorded outcomes."}
                    </p>
                  </div>
                </div>
                <div className="sr-only">
                  {metrics?.accuracy != null ? `${(metrics.accuracy * 100).toFixed(1)}%` : "—"}
                </div>
              </div>

              <div className="border border-[#E5E5E5] bg-[#FAFAFA] p-6 space-y-2">
                <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-[#767676]">
                  <span>Mean Purchase Prob.</span>
                  <Sparkles className="w-4 h-4 text-black" />
                </div>
                <div className="text-3xl font-light tabular-nums">
                  {metrics?.mean_purchase_probability != null
                    ? `${(metrics.mean_purchase_probability * 100).toFixed(1)}%`
                    : "—"}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {([ ["Live Precision", metrics?.precision], ["Live Recall", metrics?.recall], ["Live F1", metrics?.f1], ["Live Specificity", metrics?.specificity] ] as const).map(([label, value]) => (
                <div key={label} className="border border-[#E5E5E5] p-5 space-y-2">
                  <div className="text-[10px] uppercase tracking-[0.18em] text-[#767676]">{label}</div>
                  <div className="text-2xl font-light tabular-nums">{value != null ? `${(value * 100).toFixed(1)}%` : "—"}</div>
                </div>
              ))}
            </div>
            {metrics?.confusion_matrix && (
              <div className="border border-[#E5E5E5] p-5">
                <h3 className="text-[10px] uppercase tracking-[0.18em] text-[#767676] mb-3">Live confusion matrix · actual rows / predicted columns</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  {([["True negative", "true_negative"], ["False positive", "false_positive"], ["False negative", "false_negative"], ["True positive", "true_positive"]] as const).map(([label, key]) => (
                    <div key={key} className="bg-[#FAFAFA] p-3"><div className="text-[#767676]">{label}</div><div className="text-lg tabular-nums mt-1">{metrics.confusion_matrix?.[key] ?? 0}</div></div>
                  ))}
                </div>
              </div>
            )}

            {metrics?.store_evaluation && (
              <section className="border border-[#E5E5E5] p-6 space-y-5" aria-labelledby="store-evaluation-title">
                <div className="border-b border-[#EFEFEF] pb-3">
                  <h2 id="store-evaluation-title" className="text-xs uppercase tracking-[0.2em] font-semibold">Store Outcome Evaluation</h2>
                  <p className="mt-1 text-[11px] text-[#767676]">Observed outcomes only · model {metrics.store_evaluation.model_version || "unavailable"} · n={metrics.store_evaluation.sample_size}</p>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="bg-[#FAFAFA] p-4"><div className="text-[10px] uppercase text-[#767676]">Prediction coverage</div><div className="mt-1 text-lg">{metrics.store_evaluation.prediction_coverage == null ? "—" : `${(metrics.store_evaluation.prediction_coverage * 100).toFixed(1)}%`}</div><div className="text-[10px] text-[#767676]">{metrics.store_evaluation.prediction_coverage_count} / {metrics.store_evaluation.completed_sessions}</div></div>
                  <div className="bg-[#FAFAFA] p-4"><div className="text-[10px] uppercase text-[#767676]">Known outcome coverage</div><div className="mt-1 text-lg">{metrics.store_evaluation.known_outcome_coverage == null ? "—" : `${(metrics.store_evaluation.known_outcome_coverage * 100).toFixed(1)}%`}</div></div>
                  <div className="bg-[#FAFAFA] p-4"><div className="text-[10px] uppercase text-[#767676]">Brier score</div><div className="mt-1 text-lg">{metrics.store_evaluation.brier_score?.toFixed(3) ?? "—"}</div></div>
                  <div className="bg-[#FAFAFA] p-4"><div className="text-[10px] uppercase text-[#767676]">Calibration error</div><div className="mt-1 text-lg">{metrics.store_evaluation.expected_calibration_error == null ? "—" : `${(metrics.store_evaluation.expected_calibration_error * 100).toFixed(1)}%`}</div></div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left text-[11px]">
                    <thead><tr className="border-b border-[#E5E5E5] text-[#767676]"><th className="py-2 pr-3">Threshold</th><th className="py-2 pr-3">Sample</th><th className="py-2 pr-3">Precision</th><th className="py-2 pr-3">Recall</th><th className="py-2 pr-3">F1</th><th className="py-2">Specificity</th></tr></thead>
                    <tbody>{metrics.store_evaluation.threshold_metrics.map((row) => (
                      <tr key={row.threshold} className="border-b border-[#F0F0F0]">
                        <td className="py-2 pr-3 font-mono">{(row.threshold * 100).toFixed(0)}%{row.is_deployed_threshold ? " · deployed" : ""}</td>
                        <td className="py-2 pr-3">{row.sample_size}</td>
                        <td className="py-2 pr-3">{row.precision == null ? "—" : `${(row.precision * 100).toFixed(1)}%`}</td>
                        <td className="py-2 pr-3">{row.recall == null ? "—" : `${(row.recall * 100).toFixed(1)}%`}</td>
                        <td className="py-2 pr-3">{row.f1 == null ? "—" : `${(row.f1 * 100).toFixed(1)}%`}</td>
                        <td className="py-2">{row.specificity == null ? "—" : `${(row.specificity * 100).toFixed(1)}%`}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-[10px] text-[#555555]">
                  <div><h3 className="mb-2 uppercase tracking-[0.16em] text-[#767676]">Calibration by probability band</h3>{metrics.store_evaluation.calibration_bins.map((bin) => <div key={bin.lower_bound} className="flex justify-between border-b border-[#F0F0F0] py-1"><span>{(bin.lower_bound * 100).toFixed(0)}–{(bin.upper_bound * 100).toFixed(0)}% · n={bin.sample_size}</span><span>{bin.mean_probability == null ? "—" : `${(bin.mean_probability * 100).toFixed(1)}%`} predicted / {bin.observed_rate == null ? "—" : `${(bin.observed_rate * 100).toFixed(1)}%`} observed</span></div>)}</div>
                  <div>
                    <h3 className="mb-2 uppercase tracking-[0.16em] text-[#767676]">Consecutive 30-day windows</h3>
                    {(["recent_30_days", "previous_30_days"] as const).map((windowName) => {
                      const window = metrics.store_evaluation?.rolling_30_day[windowName];
                      return <p key={windowName} className="mb-1">{windowName === "recent_30_days" ? "Recent" : "Previous"}: {window?.predictions ?? 0} scored / {window?.completed_sessions ?? 0} completed; {window?.known_outcomes ?? 0} known outcomes; mean score {window?.mean_purchase_probability == null ? "n/a" : `${(window.mean_purchase_probability * 100).toFixed(1)}%`}; observed purchases {window?.observed_purchase_rate == null ? "n/a" : `${(window.observed_purchase_rate * 100).toFixed(1)}%`}.</p>;
                    })}
                    <p className="mt-2">Mean score shift: {metrics.store_evaluation.mean_score_shift == null ? "not enough scored visits" : `${metrics.store_evaluation.mean_score_shift >= 0 ? "+" : ""}${(metrics.store_evaluation.mean_score_shift * 100).toFixed(1)} percentage points`}.</p>
                    <p>Observed purchase-rate shift: {metrics.store_evaluation.observed_purchase_rate_shift == null ? "not enough known outcomes" : `${metrics.store_evaluation.observed_purchase_rate_shift >= 0 ? "+" : ""}${(metrics.store_evaluation.observed_purchase_rate_shift * 100).toFixed(1)} percentage points`}.</p>
                    <p className="mt-2 text-[#767676]">{metrics.store_evaluation.drift_note}</p>
                  </div>
                </div>
              </section>
            )}

            {metrics?.telemetry_coverage && (
              <section className="border border-[#E5E5E5] p-6 space-y-4" aria-labelledby="telemetry-coverage-title">
                <div className="border-b border-[#EFEFEF] pb-3"><h2 id="telemetry-coverage-title" className="text-xs uppercase tracking-[0.2em] font-semibold">Consented Telemetry Coverage</h2><p className="mt-1 text-[11px] text-[#767676]">Aggregate counts only; no session tokens, visitor IDs, search text, or page paths.</p></div>
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                  <div className="bg-[#FAFAFA] p-3"><div className="text-[10px] text-[#767676]">Consented sessions</div><div className="mt-1 text-lg">{metrics.telemetry_coverage.consented_sessions}</div></div>
                  <div className="bg-[#FAFAFA] p-3"><div className="text-[10px] text-[#767676]">Sessions with page views</div><div className="mt-1 text-lg">{metrics.telemetry_coverage.sessions_with_page_view}</div></div>
                  <div className="bg-[#FAFAFA] p-3"><div className="text-[10px] text-[#767676]">Sessions with durations</div><div className="mt-1 text-lg">{metrics.telemetry_coverage.sessions_with_page_duration}</div></div>
                  <div className="bg-[#FAFAFA] p-3"><div className="text-[10px] text-[#767676]">Completed, no page view</div><div className="mt-1 text-lg">{metrics.telemetry_coverage.completed_without_page_view}</div></div>
                  <div className="bg-[#FAFAFA] p-3"><div className="text-[10px] text-[#767676]">Viewed, no duration</div><div className="mt-1 text-lg">{metrics.telemetry_coverage.completed_with_page_view_without_duration}</div></div>
                </div>
                <div className="flex flex-wrap gap-x-6 gap-y-2 text-[11px] text-[#555555]"><span>Delivery errors: <strong>{metrics.telemetry_coverage.delivery_errors}</strong></span>{Object.entries(metrics.telemetry_coverage.sessions_with_last_delivery_error_by_code).map(([code, total]) => <span key={code}>Last error {code}: <strong>{total} sessions</strong></span>)}<span>History minimums: {metrics.telemetry_coverage.minimum_bounce_sessions} prior sessions / {metrics.telemetry_coverage.minimum_exit_page_views} page views</span></div>
                <div className="flex flex-wrap gap-2 text-[10px]">{Object.entries(metrics.telemetry_coverage.event_counts).map(([event, total]) => <span key={event} className="border border-[#E5E5E5] bg-[#FAFAFA] px-2 py-1">{event}: {total}</span>)}</div>
                <p className="text-[10px] text-[#767676]">{metrics.telemetry_coverage.readiness_note}</p>
              </section>
            )}

            {/* Live Client Session Telemetry Buffer */}
            <div className="border border-[#E5E5E5] p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#EFEFEF] pb-4">
                <div>
                  <h2 className="text-xs uppercase tracking-[0.2em] font-semibold">
                    Current Browser Session Telemetry Stream
                  </h2>
                  <p className="text-[11px] text-[#767676] mt-1">
                    Live events captured by <code className="bg-[#F4F4F4] px-1">TrackingProvider</code> and forwarded to <code className="bg-[#F4F4F4] px-1">/api/tracking/events</code>.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="text-[11px] bg-[#FAFAFA] border border-[#E5E5E5] px-3 py-1.5">
                    Analytics {analyticsConsent === "granted" ? "enabled" : analyticsConsent === "denied" ? "off" : "not selected"} |{" "}
                    {currentSession?.backendConnected ? "Synced to Django" : currentSession ? "Local Telemetry Buffer" : "No active session"}
                  </div>
                  {currentSession && analyticsConsent === "granted" && <button
                    type="button"
                    onClick={() => void endSession()}
                    className="px-3 py-1.5 border border-black text-[10px] uppercase tracking-[0.16em] hover:bg-black hover:text-white transition"
                  >
                    End Session
                  </button>}
                </div>
              </div>

              <div className="flex flex-wrap gap-x-5 gap-y-1 text-[10px] text-[#767676]">
                <span>Delivery attempts: {deliveryDiagnostics.attempts}</span>
                <span>Delivered: {deliveryDiagnostics.delivered}</span>
                <span>Errors: {deliveryDiagnostics.errors}</span>
                {deliveryDiagnostics.lastErrorCode && <span>Last error: {deliveryDiagnostics.lastErrorCode} at {deliveryDiagnostics.lastErrorAt ? new Date(deliveryDiagnostics.lastErrorAt).toLocaleTimeString() : "unknown time"}</span>}
              </div>

              {recentEvents.length === 0 ? (
                <p className="text-xs text-[#767676] py-3" role="status">
                  {analyticsConsent === "granted"
                    ? "Browse products, search fragrances, or add items to your bag to populate live session events."
                    : "Optional analytics are off until enabled in Privacy Settings; shopping and checkout continue normally."}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E5E5E5] text-[10px] uppercase tracking-[0.18em] text-[#767676]">
                        <th className="py-2 pr-4">Event</th>
                        <th className="py-2 pr-4">Page Type</th>
                        <th className="py-2 pr-4">Path</th>
                        <th className="py-2 pr-4">Product ID</th>
                        <th className="py-2 pr-4">Duration</th>
                        <th className="py-2">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentEvents.slice(0, 12).map((ev, idx) => (
                        <tr key={`${ev.created_at}-${idx}`} className="border-b border-[#F2F2F2]">
                          <td className="py-2.5 pr-4 font-semibold">{ev.event_type}</td>
                          <td className="py-2.5 pr-4 text-[#555555]">{ev.page_type}</td>
                          <td className="py-2.5 pr-4 font-mono text-[11px]">{ev.page_path}</td>
                          <td className="py-2.5 pr-4 tabular-nums">{ev.product ?? "—"}</td>
                          <td className="py-2.5 pr-4 tabular-nums">
                            {ev.duration_seconds != null ? `${ev.duration_seconds}s` : "—"}
                          </td>
                          <td className="py-2.5 text-[#767676]">
                            {new Date(ev.created_at).toLocaleTimeString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Backend Tracked Sessions + Feature Vector + Predict Trigger */}
            <div className="border border-[#E5E5E5] p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="text-xs uppercase tracking-[0.2em] font-semibold">
                  Tracked Sessions &amp; Feature Inspection ({sessionCount})
                </h2>
                <span className="text-[11px] text-[#767676]">
                  Source: <code className="bg-[#F4F4F4] px-1">GET /api/tracking/sessions/</code> &amp;{" "}
                  <code className="bg-[#F4F4F4] px-1">GET /api/predictions/admin/predictions/</code>
                </span>
              </div>

              <form
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 border-b border-[#EFEFEF] pb-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  setSessionPage(1);
                  setSessionQuery(sessionSearchInput.trim());
                }}
              >
                <label className="text-[10px] uppercase tracking-[0.14em] text-[#767676]">
                  Session ID
                  <input
                    type="number"
                    min="1"
                    value={sessionSearchInput}
                    onChange={(event) => setSessionSearchInput(event.target.value)}
                    placeholder="Search ID"
                    className="mt-1 w-full border border-[#D4D4D4] bg-white px-3 py-2 text-xs normal-case tracking-normal text-black"
                  />
                </label>
                <label className="text-[10px] uppercase tracking-[0.14em] text-[#767676]">
                  Session
                  <select
                    value={sessionStatus}
                    onChange={(event) => { setSessionPage(1); setSessionStatus(event.target.value); }}
                    className="mt-1 w-full border border-[#D4D4D4] bg-white px-3 py-2 text-xs normal-case tracking-normal text-black"
                  >
                    <option value="">All sessions</option>
                    <option value="active">Active</option>
                    <option value="completed">Completed</option>
                  </select>
                </label>
                <label className="text-[10px] uppercase tracking-[0.14em] text-[#767676]">
                  Visitor
                  <select
                    value={sessionVisitorType}
                    onChange={(event) => { setSessionPage(1); setSessionVisitorType(event.target.value); }}
                    className="mt-1 w-full border border-[#D4D4D4] bg-white px-3 py-2 text-xs normal-case tracking-normal text-black"
                  >
                    <option value="">All visitor types</option>
                    <option value="New_Visitor">New</option>
                    <option value="Returning_Visitor">Returning</option>
                    <option value="Other">Other</option>
                  </select>
                </label>
                <label className="text-[10px] uppercase tracking-[0.14em] text-[#767676]">
                  Outcome
                  <select
                    value={sessionOutcome}
                    onChange={(event) => { setSessionPage(1); setSessionOutcome(event.target.value); }}
                    className="mt-1 w-full border border-[#D4D4D4] bg-white px-3 py-2 text-xs normal-case tracking-normal text-black"
                  >
                    <option value="">All outcomes</option>
                    <option value="purchased">Purchased</option>
                    <option value="no_purchase">No purchase</option>
                    <option value="unknown">Pending</option>
                  </select>
                </label>
                <div className="flex items-end gap-2">
                  <button
                    type="submit"
                    className="px-4 py-2 bg-black text-white text-[10px] uppercase tracking-[0.14em]"
                  >
                    Search
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSessionSearchInput("");
                      setSessionQuery("");
                      setSessionStatus("");
                      setSessionVisitorType("");
                      setSessionOutcome("");
                      setSessionPage(1);
                    }}
                    className="px-3 py-2 border border-[#D4D4D4] text-[10px] uppercase tracking-[0.14em]"
                  >
                    Clear
                  </button>
                </div>
              </form>

              {sessions.length === 0 ? (
                <p className="text-xs text-[#767676]">
                  No sessions match these filters. Sign in as an admin to review all visitors (current mode: {authMode || "guest"}).
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E5E5E5] text-[10px] uppercase tracking-[0.18em] text-[#767676]">
                        <th className="py-2.5 pr-4">Session ID</th>
                        <th className="py-2.5 pr-4">Visitor</th>
                        <th className="py-2.5 pr-4">Browser / OS</th>
                        <th className="py-2.5 pr-4">Outcome</th>
                        <th className="py-2.5 pr-4">Prediction</th>
                        <th className="py-2.5">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sessions.map((s) => (
                        <tr key={s.id} className="border-b border-[#F2F2F2]">
                          <td className="py-3 pr-4 font-medium">#{s.id}</td>
                          <td className="py-3 pr-4">{s.visitor_type}</td>
                          <td className="py-3 pr-4 text-[#555555]">
                            {s.browser || "Unknown"} / {s.operating_system || "Unknown"}
                          </td>
                          <td className="py-3 pr-4">
                            {s.revenue === true ? "Purchased" : s.revenue === false ? "No Purchase" : "Pending"}
                          </td>
                          <td className="py-3 pr-4 tabular-nums">
                            {s.purchase_probability != null
                              ? `${s.predicted_purchase ? "Purchase intent" : "No purchase signal"} (${(s.purchase_probability * 100).toFixed(1)}%)`
                              : "Unpredicted"}
                          </td>
                          <td className="py-3 flex flex-wrap gap-2">
                            {(() => {
                              const readiness = sessionReadiness[s.id];
                              const label = readiness?.ready ? "Ready" : readiness?.state === "PREDICTED" ? "Predicted" : readiness?.state === "OUTCOME_ALREADY_RECORDED" ? "Outcome recorded" : readiness?.state === "WAITING_FOR_HISTORY" ? "Waiting for history" : readiness?.state === "WAITING_FOR_SESSION_DATA" ? "Collecting session data" : readiness?.state === "INCOMPLETE_SESSION_DATA" ? "Missing data" : "Inspect first";
                              return <span title={readiness?.detail} className={`self-center text-[10px] ${readiness?.ready ? "text-[#315A3C]" : "text-[#8A5B24]"}`}>{label}</span>;
                            })()}
                            <button
                              type="button"
                              onClick={() => handleInspectFeatures(s.id)}
                              className="px-3 py-1.5 border border-black text-[10px] uppercase tracking-[0.14em] hover:bg-black hover:text-white transition"
                            >
                              Features
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRunPrediction(s.id)}
                              disabled={!sessionReadiness[s.id]?.ready}
                              title={sessionReadiness[s.id]?.detail || "Inspect session features to check readiness."}
                              className="px-3 py-1.5 bg-black text-white text-[10px] uppercase tracking-[0.14em] hover:bg-[#222222] transition disabled:cursor-not-allowed disabled:bg-[#B8B8B8] disabled:text-white"
                            >
                              Predict
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-[#EFEFEF] pt-4 text-[11px] text-[#767676]">
                <span>Page {sessionPage} · {sessionCount} session(s)</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={sessionPage <= 1}
                    onClick={() => setSessionPage((page) => Math.max(1, page - 1))}
                    className="px-3 py-1.5 border border-[#D4D4D4] disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={!sessionHasNext}
                    onClick={() => setSessionPage((page) => page + 1)}
                    className="px-3 py-1.5 border border-[#D4D4D4] disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>

              {selectedFeatures && (
                <div className="border border-black bg-[#FAFAFA] p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="text-xs uppercase tracking-[0.18em] font-semibold">
                      Session #{selectedFeatures.sessionId} Feature Vector (
                      {selectedFeatures.data.feature_contract_version})
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedFeatures(null)}
                      className="text-[10px] uppercase tracking-[0.16em] underline"
                    >
                      Close
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 text-xs">
                    {Object.entries(selectedFeatures.data.features || {}).map(([key, val]) => (
                      <div key={key} className="bg-white border border-[#E5E5E5] p-3">
                        <div className="text-[10px] uppercase tracking-[0.12em] text-[#767676] truncate">
                          {key}
                        </div>
                        <div className="font-semibold mt-1">{String(val)}</div>
                      </div>
                    ))}
                  </div>
                  {selectedFeatures.data.prediction_readiness && <div className={`border p-3 text-xs ${selectedFeatures.data.prediction_readiness.ready ? "border-[#9BB7A4] bg-[#F4F8F4] text-[#315A3C]" : "border-[#E4C99B] bg-[#FCF8F0] text-[#76501F]"}`}>
                    <strong>{selectedFeatures.data.prediction_readiness.ready ? "Ready to predict" : selectedFeatures.data.prediction_readiness.state === "OUTCOME_ALREADY_RECORDED" ? "Outcome already recorded" : selectedFeatures.data.prediction_readiness.state === "WAITING_FOR_HISTORY" ? "Waiting for history" : selectedFeatures.data.prediction_readiness.state === "WAITING_FOR_SESSION_DATA" ? "Collecting session data" : "More telemetry needed"}</strong>
                    <span className="ml-2">{selectedFeatures.data.prediction_readiness.detail}</span>
                  </div>}
                  {Object.keys(selectedFeatures.data.prediction_readiness?.reasons || {}).length > 0 && <div className="border-t border-[#E5E5E5] pt-3 space-y-2">
                    <div className="text-[10px] uppercase tracking-[0.15em] text-[#8A5B24]">Required inputs still needed</div>
                    {Object.entries(selectedFeatures.data.prediction_readiness?.reasons || {}).map(([name, reason]) => <div key={name} className="text-[11px] text-[#76501F]"><span className="font-mono">{name}</span>: {reason}</div>)}
                  </div>}
                </div>
              )}

              {predictions.length > 0 && (
                <div className="pt-4 border-t border-[#EFEFEF] space-y-3">
                  <h3 className="text-[11px] uppercase tracking-[0.18em] font-semibold text-[#555555]">
                    Latest Stored Predictions ({predictions.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {predictions.slice(0, 6).map((p) => (
                      <div key={p.id} className="border border-[#E5E5E5] p-4 text-xs space-y-1">
                        <div className="flex justify-between font-semibold">
                          <span>Session #{p.id}</span>
                          <span>{p.predicted_purchase ? "High Intent" : "Low Intent"}</span>
                        </div>
                        <div className="text-[#666666]">
                          Probability:{" "}
                          {p.purchase_probability != null
                            ? `${(p.purchase_probability * 100).toFixed(1)}%`
                            : "—"}
                        </div>
                        <div className="text-[11px] text-[#767676]">
                          Model: {p.model_version || "default"}
                        </div>
                        {p.suggested_strategy && <div className="mt-3 border-t border-[#EFEFEF] pt-3 space-y-1">
                          <div className="text-[10px] uppercase tracking-[0.14em] text-[#555555]">Admin-only suggestion · {p.suggested_strategy.label}</div>
                          <p className="text-[11px] leading-relaxed text-[#666666]">{p.suggested_strategy.detail}</p>
                        </div>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: CATALOG & STOCK MANAGEMENT */}
        {activeTab === "catalog" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            {/* Create Forms */}
            <div className="lg:col-span-5 space-y-8">
              <form onSubmit={handleCreateCategory} className="border border-[#E5E5E5] bg-[#FAFAFA] p-6 space-y-4">
                <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] font-semibold">
                  <Plus className="w-4 h-4" />
                  <span>Add Fragrance Category</span>
                </div>
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Category Name (e.g. Extrait de Parfum)"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#D4D4D4] text-xs outline-none focus:border-black"
                />
                <input
                  type="text"
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Short editorial description"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#D4D4D4] text-xs outline-none focus:border-black"
                />
                <button
                  type="submit"
                  className="w-full py-3 bg-black text-white text-[11px] uppercase tracking-[0.2em] font-semibold hover:bg-[#222222] transition"
                >
                  Save Category
                </button>
              </form>

              <form onSubmit={handleCreateProduct} className="border border-[#E5E5E5] bg-[#FAFAFA] p-6 space-y-4">
                <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] font-semibold">
                  <Plus className="w-4 h-4" />
                  <span>Add Fragrance Product</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.14em] text-[#666666] mb-1">
                      Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={prodName}
                      onChange={(e) => setProdName(e.target.value)}
                      placeholder="ABIR NOIR"
                      className="w-full px-3 py-2 bg-white border border-[#D4D4D4] text-xs outline-none focus:border-black"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.14em] text-[#666666] mb-1">
                      Brand
                    </label>
                    <input
                      type="text"
                      value={prodBrand}
                      onChange={(e) => setProdBrand(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-[#D4D4D4] text-xs outline-none focus:border-black"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.14em] text-[#666666] mb-1">
                      Category ID
                    </label>
                    {categories.length > 0 ? (
                      <select
                        value={prodCategory}
                        onChange={(e) => setProdCategory(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-[#D4D4D4] text-xs outline-none focus:border-black"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="number"
                        value={prodCategory || "1"}
                        onChange={(e) => setProdCategory(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-[#D4D4D4] text-xs outline-none focus:border-black"
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.14em] text-[#666666] mb-1">
                      Gender
                    </label>
                    <select
                      value={prodGender}
                      onChange={(e) => setProdGender(e.target.value as "WOMEN" | "MEN" | "UNISEX")}
                      className="w-full px-3 py-2 bg-white border border-[#D4D4D4] text-xs outline-none focus:border-black"
                    >
                      <option value="WOMEN">WOMEN</option>
                      <option value="MEN">MEN</option>
                      <option value="UNISEX">UNISEX</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.14em] text-[#666666] mb-1">
                      Price ($)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={prodPrice}
                      onChange={(e) => setProdPrice(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-[#D4D4D4] text-xs outline-none focus:border-black"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.14em] text-[#666666] mb-1">
                      Orig. Price
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={prodOrigPrice}
                      onChange={(e) => setProdOrigPrice(e.target.value)}
                      placeholder="Optional"
                      className="w-full px-3 py-2 bg-white border border-[#D4D4D4] text-xs outline-none focus:border-black"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.14em] text-[#666666] mb-1">
                      Volume (ml)
                    </label>
                    <input
                      type="number"
                      value={prodVolume}
                      onChange={(e) => setProdVolume(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-[#D4D4D4] text-xs outline-none focus:border-black"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.14em] text-[#666666] mb-1">
                      Concentration
                    </label>
                    <input
                      type="text"
                      value={prodConc}
                      onChange={(e) => setProdConc(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-[#D4D4D4] text-xs outline-none focus:border-black"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.14em] text-[#666666] mb-1">
                      Family
                    </label>
                    <input
                      type="text"
                      value={prodFamily}
                      onChange={(e) => setProdFamily(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-[#D4D4D4] text-xs outline-none focus:border-black"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.14em] text-[#666666] mb-1">
                      Stock
                    </label>
                    <input
                      type="number"
                      value={prodStock}
                      onChange={(e) => setProdStock(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-[#D4D4D4] text-xs outline-none focus:border-black"
                    />
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={prodDesc}
                  onChange={(e) => setProdDesc(e.target.value)}
                  placeholder="Fragrance notes & description..."
                  className="w-full px-3 py-2 bg-white border border-[#D4D4D4] text-xs outline-none focus:border-black"
                />

                <button
                  type="submit"
                  className="w-full py-3 bg-black text-white text-[11px] uppercase tracking-[0.2em] font-semibold hover:bg-[#222222] transition"
                >
                  Create Product
                </button>
              </form>
            </div>

            {/* Product Inventory Table */}
            <div className="lg:col-span-7 border border-[#E5E5E5] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-4">
                <h2 className="text-xs uppercase tracking-[0.2em] font-semibold">
                  Catalog Inventory ({products.length > 0 ? products.length : ABIR_PRODUCTS.length})
                </h2>
                <span className="text-[11px] text-[#767676]">
                  {products.length > 0 ? "Live Django Catalog" : "Local Fallback Catalog"}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E5E5] text-[10px] uppercase tracking-[0.18em] text-[#767676]">
                      <th className="py-2.5 pr-4">ID</th>
                      <th className="py-2.5 pr-4">Product</th>
                      <th className="py-2.5 pr-4">Gender</th>
                      <th className="py-2.5 pr-4">Price</th>
                      <th className="py-2.5 pr-4">Stock</th>
                      <th className="py-2.5">Quick Edit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.length > 0
                      ? products.map((p) => (
                          <tr key={p.id} className="border-b border-[#F2F2F2]">
                            <td className="py-3 pr-4 font-mono">#{p.id}</td>
                            <td className="py-3 pr-4">
                              <div className="font-medium uppercase">{p.name}</div>
                              <div className="text-[11px] text-[#767676]">
                                {p.concentration} · {p.volume_ml}ml
                              </div>
                            </td>
                            <td className="py-3 pr-4">{p.gender}</td>
                            <td className="py-3 pr-4 tabular-nums">${p.price}</td>
                            <td className="py-3 pr-4 tabular-nums font-medium">{p.stock}</td>
                            <td className="py-3">
                              <div className="flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handlePatchProductStock(p, 5)}
                                  className="px-2 py-1 border border-[#D4D4D4] hover:border-black text-[10px]"
                                >
                                  +5
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handlePatchProductStock(p, -1)}
                                  className="px-2 py-1 border border-[#D4D4D4] hover:border-black text-[10px]"
                                >
                                  -1
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      : ABIR_PRODUCTS.map((p) => (
                          <tr key={p.id} className="border-b border-[#F2F2F2]">
                            <td className="py-3 pr-4 font-mono">{p.id}</td>
                            <td className="py-3 pr-4">
                              <div className="font-medium uppercase">{p.name}</div>
                              <div className="text-[11px] text-[#767676]">
                                {p.concentration} · {p.volume_ml}ml
                              </div>
                            </td>
                            <td className="py-3 pr-4">{p.gender}</td>
                            <td className="py-3 pr-4 tabular-nums">${p.price}</td>
                            <td className="py-3 pr-4 tabular-nums font-medium">{p.stock}</td>
                            <td className="py-3 text-[11px] text-[#767676]">Seeded</td>
                          </tr>
                        ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: ORDERS MANAGEMENT */}
        {activeTab === "orders" && (
          <div className="border border-[#E5E5E5] p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-4">
              <h2 className="text-xs uppercase tracking-[0.2em] font-semibold">
                Order Fulfillment Queue
              </h2>
              <span className="text-[11px] text-[#767676]">
                Endpoint: <code className="bg-[#F4F4F4] px-1">PATCH /api/orders/admin/&#123;id&#125;/status/</code>
              </span>
            </div>

            {effectiveOrders.length === 0 ? (
              <p className="text-xs text-[#767676] py-6">
                No orders found yet. Place an order on <Link href="/checkout" className="underline text-black">/checkout</Link> or connect to the running Django server.
              </p>
            ) : (
              <div className="space-y-4">
                {effectiveOrders.map((order) => (
                  <div
                    key={order.id}
                    className="border border-[#E5E5E5] bg-[#FAFAFA] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 text-xs">
                      <div className="flex items-center gap-3">
                        <span className="font-semibold text-sm">Order #{order.id}</span>
                        <span className="px-2.5 py-0.5 bg-white border border-black text-[10px] uppercase tracking-[0.14em] font-semibold">
                          {order.status}
                        </span>
                      </div>
                      <div className="text-[#555555]">
                        {order.shipping_name} · {order.shipping_address}, {order.shipping_city}
                      </div>
                      <div className="text-[11px] text-[#767676]">
                        {order.items.length} item(s) · Total: <strong className="text-black">${order.total}</strong>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {ORDER_STATUSES.map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={order.status === st}
                          onClick={() => handleUpdateOrderStatus(order.id, st)}
                          className={`px-3 py-1.5 text-[10px] uppercase tracking-[0.14em] border transition ${
                            order.status === st
                              ? "bg-black text-white border-black"
                              : "bg-white text-[#4A4A4A] border-[#D4D4D4] hover:border-black"
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      <AbirFooter />
      <AbirOverlays />
    </div>
  );
}
