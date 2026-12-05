"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { LogOut, Star, ShoppingBag, Sparkles, ArrowRight, Package, Shield } from "lucide-react";
import { AbirHeader } from "@/components/AbirHeader";
import { AbirFooter } from "@/components/AbirFooter";
import { AbirOverlays } from "@/components/AbirOverlays";
import { useAuth } from "@/context/AuthContext";
import { OrderRecord, useCart } from "@/context/CartContext";

interface VisitSession {
  id: number;
  started_at: string;
  ended_at: string | null;
  revenue: boolean | null;
  visitor_type: string;
  predicted_purchase: boolean | null;
  purchase_probability: string | number | null;
  model_version: string;
}

export default function AccountPage() {
  const { user, accessToken, authMode, isReady, signOut, refreshAccessToken } = useAuth();
  const { totalCount, wishlistIds, previewOrders, openBag, openWishlist } = useCart();
  const [backendOrders, setBackendOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [visitHistory, setVisitHistory] = useState<VisitSession[]>([]);
  const [visitsLoading, setVisitsLoading] = useState(false);
  const [visitsError, setVisitsError] = useState<string | null>(null);
  const [visitsPage, setVisitsPage] = useState(1);
  const [visitsHaveMore, setVisitsHaveMore] = useState(false);

  useEffect(() => {
    if (!user || authMode !== "backend" || !accessToken) return;
    let active = true;
    const raf = window.requestAnimationFrame(async () => {
      if (!active) return;
      setOrdersLoading(true);
      try {
        const res = await fetch("/api/orders", {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (res.ok && active) {
          const data = await res.json();
          const list = Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : [];
          setBackendOrders(
            list.map((o: OrderRecord) => ({
              ...o,
              mode: "backend",
            }))
          );
        }
      } catch {
        // Fallback smoothly to previewOrders
      } finally {
        if (active) setOrdersLoading(false);
      }
    });
    return () => {
      active = false;
      window.cancelAnimationFrame(raf);
    };
  }, [user, authMode, accessToken]);

  useEffect(() => {
    if (!user || authMode !== "backend" || !accessToken) {
      setVisitHistory([]);
      setVisitsPage(1);
      setVisitsHaveMore(false);
      return;
    }
    let active = true;
    const raf = window.requestAnimationFrame(async () => {
      if (!active) return;
      setVisitsLoading(true);
      setVisitsError(null);
      try {
        let token = accessToken;
        const url = `/api/tracking/sessions?page=${visitsPage}&page_size=25&owner=self`;
        let response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
        if (response.status === 401) {
          const fresh = await refreshAccessToken();
          if (fresh) {
            token = fresh;
            response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
          }
        }
        if (!response.ok) throw new Error("Visit history is temporarily unavailable.");
        const payload = await response.json();
        const results: VisitSession[] = Array.isArray(payload?.results) ? payload.results : [];
        if (!active) return;
        setVisitHistory((current) => visitsPage === 1 ? results : [...current, ...results]);
        setVisitsHaveMore(Boolean(payload?.next));
      } catch (error) {
        if (active) setVisitsError(error instanceof Error ? error.message : "Visit history is temporarily unavailable.");
      } finally {
        if (active) setVisitsLoading(false);
      }
    });
    return () => {
      active = false;
      window.cancelAnimationFrame(raf);
    };
  }, [accessToken, authMode, refreshAccessToken, user?.id, visitsPage]);

  const orders = backendOrders.length > 0 ? backendOrders : previewOrders;

  return (
    <div className="min-h-screen bg-white text-[#1D1D1D]">
      <AbirHeader activeSubNav="account" />

      <div className="max-w-[1440px] mx-auto px-6 sm:px-12 py-4 text-[11px] uppercase tracking-[0.14em] text-[#767676] flex items-center gap-2">
        <Link href="/" className="hover:text-black">The Holiday Selection</Link>
        <span>/</span>
        <span className="text-black font-medium">My Account</span>
      </div>

      <main className="max-w-4xl mx-auto px-6 py-12 pb-24 space-y-10">
        {!isReady ? (
          <div className="py-20 text-center text-xs uppercase tracking-[0.2em] text-[#767676]">
            Loading Profile...
          </div>
        ) : !user ? (
          <div className="border border-[#E5E5E5] bg-[#FAFAFA] p-10 sm:p-14 text-center space-y-6">
            <div className="text-[11px] uppercase tracking-[0.22em] text-[#767676]">
              House of ABIR
            </div>
            <h1 className="text-3xl font-light uppercase tracking-[0.14em] text-black">
              MY ACCOUNT
            </h1>
            <p className="text-sm text-[#555555] max-w-md mx-auto">
              Sign in or create an account to view your saved selection, shopping bag, order history, and personalized scent consultation.
            </p>
            <div className="flex flex-wrap justify-center gap-4 pt-2">
              <Link
                href="/sign-in"
                className="px-8 py-4 bg-black text-white text-xs uppercase tracking-[0.22em] font-semibold hover:bg-[#222222] transition"
              >
                Sign In
              </Link>
              <Link
                href="/sign-up"
                className="px-8 py-4 border border-black text-black text-xs uppercase tracking-[0.22em] font-semibold hover:bg-black hover:text-white transition"
              >
                Create Account
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-10">
            {/* Signed In Profile Header */}
            <div className="border border-[#E5E5E5] p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 bg-[#FAFAFA]">
              <div className="space-y-1.5">
                <div className="text-[10px] uppercase tracking-[0.22em] text-[#767676]">
                  Client Profile · {authMode === "backend" ? "Authenticated Session" : "Preview Session"}
                </div>
                <h1 className="text-2xl sm:text-3xl font-light uppercase tracking-[0.12em]">
                  WELCOME, {(user.first_name || user.username).toUpperCase()}
                </h1>
                <p className="text-xs text-[#555555] tracking-wide">
                  {user.email} · @{user.username} · Role: <span className="uppercase">{user.role}</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 self-start sm:self-center">
                {user.role === "ADMIN" && (
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-2 px-5 py-3 bg-black text-white text-xs uppercase tracking-[0.18em] hover:bg-[#222222] transition"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>Admin Console</span>
                  </Link>
                )}
                <button
                  onClick={signOut}
                  className="inline-flex items-center gap-2 px-5 py-3 border border-black text-xs uppercase tracking-[0.18em] hover:bg-black hover:text-white transition"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>

            {/* Quick Action Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <button
                onClick={openWishlist}
                className="text-left border border-[#E5E5E5] p-6 hover:border-black transition space-y-2 bg-white"
              >
                <Star className="w-4 h-4 stroke-[1.5]" />
                <div className="text-xs uppercase tracking-[0.16em] font-semibold pt-2">
                  Saved Selection ({wishlistIds.length})
                </div>
                <p className="text-xs text-[#666666]">
                  Review your favorite ABIR extraits and holiday coffrets.
                </p>
              </button>

              <button
                onClick={openBag}
                className="text-left border border-[#E5E5E5] p-6 hover:border-black transition space-y-2 bg-white"
              >
                <ShoppingBag className="w-4 h-4 stroke-[1.5]" />
                <div className="text-xs uppercase tracking-[0.16em] font-semibold pt-2">
                  Shopping Bag ({totalCount})
                </div>
                <p className="text-xs text-[#666666]">
                  Manage gift wrapping, samples, and holiday checkout.
                </p>
              </button>

              <Link
                href={totalCount > 0 ? "/checkout" : "/gift-finder"}
                className="border border-[#E5E5E5] p-6 hover:border-black transition space-y-2 bg-white block"
              >
                <Sparkles className="w-4 h-4 stroke-[1.5]" />
                <div className="text-xs uppercase tracking-[0.16em] font-semibold pt-2 flex items-center justify-between">
                  <span>{totalCount > 0 ? "Proceed to Checkout" : "Gift Finder"}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
                <p className="text-xs text-[#666666]">
                  {totalCount > 0
                    ? "Enter delivery address and confirm your bag order."
                    : "Discover tailored fragrances and seasonal gift sets."}
                </p>
              </Link>
            </div>

            {/* Order History Section (GET /api/orders/ + Local Preview Fallback) */}
            <div className="border border-[#E5E5E5] p-7 space-y-5 bg-white">
              <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-4">
                <div className="flex items-center gap-2.5">
                  <Package className="w-4 h-4 stroke-[1.5]" />
                  <h2 className="text-xs uppercase tracking-[0.2em] font-semibold">
                    Order History ({orders.length})
                  </h2>
                </div>
                <span className="text-[10px] uppercase tracking-[0.16em] text-[#767676]">
                  {authMode === "backend" && backendOrders.length > 0
                    ? "Synced with Backend"
                    : "Local Session Orders"}
                </span>
              </div>

              {ordersLoading ? (
                <div className="py-6 text-xs uppercase tracking-[0.16em] text-[#767676]">
                  Loading Order History...
                </div>
              ) : orders.length === 0 ? (
                <div className="py-6 text-xs text-[#666666] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <span>You have not placed any ABIR orders yet.</span>
                  <Link
                    href="/"
                    className="inline-flex items-center gap-2 px-5 py-2.5 border border-black text-[10px] uppercase tracking-[0.18em] font-semibold hover:bg-black hover:text-white transition self-start"
                  >
                    <span>Explore Collection</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((ord) => (
                    <div
                      key={ord.id}
                      className="border border-[#E5E5E5] bg-[#FAFAFA] p-5 space-y-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAEAEA] pb-3">
                        <div className="space-y-0.5">
                          <span className="font-semibold text-sm">Order #{ord.id}</span>
                          <div className="text-[11px] text-[#767676]">
                            {new Date(ord.created_at).toLocaleDateString()} · {ord.shipping_city}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="px-2.5 py-1 bg-white border border-black text-[10px] uppercase tracking-[0.16em] font-semibold">
                            {ord.status}
                          </span>
                          <span className="text-sm font-semibold tabular-nums">${ord.total}</span>
                        </div>
                      </div>

                      <div className="space-y-1">
                        {ord.items.map((item) => (
                          <div key={item.id} className="flex justify-between text-[#4A4A4A]">
                            <span>
                              {item.product_name} × {item.quantity}
                            </span>
                            <span className="tabular-nums">${item.subtotal}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {authMode === "backend" && (
              <section className="border border-[#E5E5E5] p-7 space-y-5 bg-white" aria-labelledby="visit-history-title">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEFEF] pb-4">
                  <div>
                    <h2 id="visit-history-title" className="text-xs uppercase tracking-[0.2em] font-semibold">
                      Visit History ({visitHistory.length})
                    </h2>
                    <p className="mt-1 text-[11px] text-[#767676]">Only sessions saved with analytics consent appear here.</p>
                  </div>
                  <span className="text-[10px] uppercase tracking-[0.16em] text-[#767676]">Private to your account</span>
                </div>

                {visitsError && <p role="status" className="border border-red-200 bg-red-50 p-3 text-xs text-red-900">{visitsError}</p>}
                {visitHistory.length === 0 && visitsLoading ? (
                  <p className="py-5 text-xs text-[#767676]">Loading visit history...</p>
                ) : visitHistory.length === 0 ? (
                  <p className="py-5 text-xs text-[#666666]">No consented shopping sessions are available yet.</p>
                ) : (
                  <div className="space-y-3">
                    {visitHistory.map((visit) => {
                      const outcome = visit.revenue === true ? "Purchase recorded" : visit.revenue === false ? "No purchase recorded" : visit.ended_at ? "Outcome pending" : "Visit in progress";
                      const hasPrediction = visit.predicted_purchase !== null;
                      const probability = visit.purchase_probability == null ? null : Number(visit.purchase_probability);
                      return (
                        <article key={visit.id} className="border border-[#EAEAEA] bg-[#FAFAFA] p-4 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-xs font-semibold">Visit · {new Date(visit.started_at).toLocaleString()}</h3>
                            <span className="text-[10px] uppercase tracking-[0.14em] text-[#555555]">{outcome}</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-[#555555]">
                            <p>Observed outcome: <strong>{outcome}</strong></p>
                            <p>
                              Model estimate: {hasPrediction
                                ? `${visit.predicted_purchase ? "Purchase intent" : "Browsing"}${probability !== null ? ` · ${(probability * 100).toFixed(1)}%` : ""}`
                                : "No prediction stored"}
                            </p>
                          </div>
                          {hasPrediction && <p className="text-[10px] text-[#767676]">Estimate from {visit.model_version || "an earlier model"}; it is separate from the observed outcome.</p>}
                        </article>
                      );
                    })}
                  </div>
                )}

                {visitsHaveMore && (
                  <button
                    type="button"
                    onClick={() => setVisitsPage((page) => page + 1)}
                    disabled={visitsLoading}
                    className="border border-black px-4 py-2.5 text-[10px] uppercase tracking-[0.16em] disabled:opacity-50"
                  >
                    {visitsLoading ? "Loading..." : "Load Older Visits"}
                  </button>
                )}
              </section>
            )}
          </div>
        )}
      </main>

      <AbirFooter breadcrumbLabel="My Account" />
      <AbirOverlays />
    </div>
  );
}
