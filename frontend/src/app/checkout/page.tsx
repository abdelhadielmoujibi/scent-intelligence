"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Lock, ShieldCheck, ShoppingBag, Sparkles, Tag, Truck, ArrowRight } from "lucide-react";
import { AbirHeader } from "@/components/AbirHeader";
import { AbirFooter } from "@/components/AbirFooter";
import { AbirOverlays } from "@/components/AbirOverlays";
import { useAuth } from "@/context/AuthContext";
import { OrderRecord, useCart } from "@/context/CartContext";
import { useTracking } from "@/context/TrackingContext";
import { useOffer } from "@/context/OfferContext";

interface AppliedCoupon {
  code: string;
  percent_off: number;
}

export default function CheckoutPage() {
  const { user, accessToken, authMode, refreshAccessToken } = useAuth();
  const {
    items,
    subtotal,
    totalCount,
    cartNotice,
    giftWrap,
    giftMessage,
    clearCart,
    savePreviewOrder,
    openBag,
  } = useCart();
  const { session, trackEvent, markSessionPurchased } = useTracking();
  const { offer, clearOffer } = useOffer();

  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [couponChecking, setCouponChecking] = useState(false);
  const autoAppliedRef = useRef<string | null>(null);

  // Display estimate only; the server recalculates the discount at checkout.
  const discount = appliedCoupon ? Math.round(subtotal * appliedCoupon.percent_off) / 100 : 0;
  const payable = Math.max(0, subtotal - discount);

  const applyCoupon = async (rawCode: string) => {
    const code = rawCode.trim().toUpperCase();
    setCouponMsg(null);
    if (!code) return;
    if (authMode !== "backend" || !accessToken) {
      setCouponMsg("Sign in to use a coupon code.");
      return;
    }
    setCouponChecking(true);
    try {
      const send = (token: string) =>
        fetch("/api/offers/coupons/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ code }),
        });
      let res = await send(accessToken);
      if (res.status === 401) {
        const fresh = await refreshAccessToken();
        if (fresh) res = await send(fresh);
      }
      const data = (await res.json().catch(() => ({}))) as { code?: string; percent_off?: number; detail?: string };
      if (res.ok && data.code && data.percent_off) {
        setAppliedCoupon({ code: data.code, percent_off: data.percent_off });
        setCouponInput(data.code);
        return;
      }
      setAppliedCoupon(null);
      setCouponMsg(data.detail || "This coupon code could not be applied.");
      if (offer?.code === code && (data.code === "COUPON_USED" || data.code === "COUPON_EXPIRED")) clearOffer();
    } catch {
      setCouponMsg("The store could not be reached to check this code.");
    } finally {
      setCouponChecking(false);
    }
  };

  // Apply the coupon offered during this visit automatically, once.
  useEffect(() => {
    if (!offer || authMode !== "backend" || !accessToken || confirmedOrder) return;
    if (autoAppliedRef.current === offer.code) return;
    autoAppliedRef.current = offer.code;
    setCouponInput(offer.code);
    void applyCoupon(offer.code);
    // applyCoupon is recreated each render; the ref guards against repeats.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offer, authMode, accessToken]);

  const [shippingName, setShippingName] = useState("");
  const [shippingPhone, setShippingPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [shippingCity, setShippingCity] = useState("");
  const [shippingPostalCode, setShippingPostalCode] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  const trackedCheckoutRef = useRef(false);
  const prefilledRef = useRef(false);
  const checkoutIdempotencyKeyRef = useRef<string | null>(null);

  const getCheckoutIdempotencyKey = () => {
    if (checkoutIdempotencyKeyRef.current) return checkoutIdempotencyKeyRef.current;
    let stored: string | null = null;
    try {
      stored = sessionStorage.getItem("abir_checkout_idempotency_key_v1");
    } catch {
      // Keep this page usable if browser session storage is disabled.
    }
    const key = stored || crypto.randomUUID();
    try {
      sessionStorage.setItem("abir_checkout_idempotency_key_v1", key);
    } catch {
      // The in-memory key still protects retries during this page view.
    }
    checkoutIdempotencyKeyRef.current = key;
    return key;
  };

  useEffect(() => {
    if (!trackedCheckoutRef.current && items.length > 0) {
      trackedCheckoutRef.current = true;
      trackEvent({
        event_type: "CHECKOUT_STARTED",
        page_type: "CHECKOUT",
        page_path: "/checkout",
      });
    }
  }, [items.length, trackEvent]);

  useEffect(() => {
    if (!user || prefilledRef.current) return;
    const raf = window.requestAnimationFrame(() => {
      const fullName = [user.first_name, user.last_name].filter(Boolean).join(" ").trim();
      setShippingName((prev) => prev || fullName || user.username);
      prefilledRef.current = true;
    });
    return () => window.cancelAnimationFrame(raf);
  }, [user]);

  const buildPreviewOrder = (): OrderRecord => ({
    id: `PREVIEW-${Date.now().toString().slice(-6)}`,
    status: "PENDING",
    total: subtotal.toFixed(2),
    shipping_name: shippingName.trim(),
    shipping_phone: shippingPhone.trim() || undefined,
    shipping_address: shippingAddress.trim(),
    shipping_city: shippingCity.trim(),
    shipping_postal_code: shippingPostalCode.trim() || undefined,
    gift_wrap: giftWrap,
    gift_message: giftMessage.trim(),
    items: items.map((item, idx) => ({
      id: idx + 1,
      product_name: item.name,
      product_brand: "ABIR",
      custom_note: item.customNote,
      unit_price: item.price.toFixed(2),
      quantity: item.quantity,
      subtotal: (item.price * item.quantity).toFixed(2),
    })),
    created_at: new Date().toISOString(),
    mode: "preview",
  });

  const handlePlaceOrder = async (e: React.FormEvent, allowPreviewFallback = false) => {
    e.preventDefault();
    if (submitting || confirmedOrder) return;
    setErrorMsg(null);

    if (items.length === 0) {
      setErrorMsg("Your shopping bag is currently empty.");
      return;
    }

    if (!shippingName.trim() || !shippingAddress.trim() || !shippingCity.trim()) {
      setErrorMsg("Please fill in your full name, street address, and city.");
      return;
    }

    setSubmitting(true);

    try {
      // Demo preview orders are local only and never claim a server purchase.
      if (allowPreviewFallback || authMode === "preview") {
        const preview = buildPreviewOrder();
        savePreviewOrder(preview);
        if (authMode !== "backend") clearCart();
        setConfirmedOrder(preview);
        return;
      }

      // Live Django backend checkout when signed in with real JWT
      if (authMode === "backend" && accessToken) {
        const payload = {
          ...(session?.backendConnected ? { session_token: session.session_token } : {}),
          shipping_name: shippingName.trim(),
          shipping_phone: shippingPhone.trim(),
          shipping_address: shippingAddress.trim(),
          shipping_city: shippingCity.trim(),
          shipping_postal_code: shippingPostalCode.trim(),
          gift_wrap: giftWrap,
          gift_message: giftMessage.trim().slice(0, 200),
          ...(appliedCoupon ? { coupon_code: appliedCoupon.code } : {}),
        };

        const sendCheckout = async (token: string) =>
          fetch("/api/orders/checkout", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
              "Idempotency-Key": getCheckoutIdempotencyKey(),
            },
            body: JSON.stringify(payload),
          });

        let tokenToUse = accessToken;
        let res = await sendCheckout(tokenToUse);

        if (res.status === 401) {
          const fresh = await refreshAccessToken();
          if (fresh) {
            tokenToUse = fresh;
            res = await sendCheckout(tokenToUse);
          }
        }

        if (res.ok) {
          const data = (await res.json()) as OrderRecord;
          const record: OrderRecord = { ...data, mode: "backend" };
          markSessionPurchased();
          clearCart();
          try {
            sessionStorage.removeItem("abir_checkout_idempotency_key_v1");
          } catch {
            // The next checkout can overwrite this key if browser storage is disabled.
          }
          checkoutIdempotencyKeyRef.current = null;
          if (record.coupon_code) clearOffer();
          setConfirmedOrder(record);
          return;
        }

        const errData = await res.json().catch(() => ({}));
        if (typeof errData?.code === "string" && errData.code.startsWith("COUPON_")) {
          // The server refused the coupon: drop it so the customer can still order.
          setAppliedCoupon(null);
          setCouponMsg(errData.detail ?? "This coupon could not be applied.");
          if (errData.code !== "COUPON_INVALID") clearOffer();
        }
        const message =
          typeof errData?.detail === "string"
            ? errData.detail
            : "Unable to complete checkout. Please check your shipping information and bag items.";
        setErrorMsg(message);
        return;
      }

      setErrorMsg("Please sign in or create an account to complete your order with the backend.");
    } catch {
      setErrorMsg("The store could not be reached. Your order was not submitted and your account bag is unchanged. Retry safely with the same checkout request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#1D1D1D]">
      <AbirHeader />

      <div className="max-w-[1440px] mx-auto px-6 sm:px-12 py-4 text-[11px] uppercase tracking-[0.14em] text-[#767676] flex items-center gap-2">
        <Link href="/" className="hover:text-black">
          The Holiday Selection
        </Link>
        <span>/</span>
        <span className="text-black font-medium">Checkout</span>
      </div>

      <main className="max-w-[1200px] mx-auto px-6 sm:px-12 py-10 pb-24">
        {confirmedOrder ? (
          <div className="max-w-2xl mx-auto border border-[#E5E5E5] bg-[#FAFAFA] p-8 sm:p-12 space-y-8">
            <div className="flex items-start justify-between gap-4 border-b border-[#E5E5E5] pb-6">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.22em] text-black font-semibold">
                  <Check className="w-4 h-4" />
                  <span>{confirmedOrder.mode === "backend" ? "Order Confirmed" : "Demo Preview Created"}</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-light uppercase tracking-[0.12em]">
                  {confirmedOrder.mode === "backend" ? "THANK YOU FOR YOUR ORDER" : "DEMO PREVIEW ONLY"}
                </h1>
                <p className="text-xs text-[#666666]">
                  Order Reference <span className="font-semibold text-black">#{confirmedOrder.id}</span> · Status:{" "}
                  <span className="uppercase tracking-[0.12em] font-semibold text-black">
                    {confirmedOrder.status}
                  </span>
                </p>
              </div>
              <span className="px-3 py-1 bg-white border border-[#E5E5E5] text-[10px] uppercase tracking-[0.16em] text-[#555555]">
                {confirmedOrder.mode === "backend" ? "Live API Order" : "Preview Order"}
              </span>
            </div>

            {confirmedOrder.mode === "preview" && (
              <p role="status" className="border border-[#E6D5B8] bg-[#FFF8EB] p-4 text-xs text-[#68491E]">
                This is a local demo preview. It was not submitted to the store, will not be shipped, and did not record a purchase.
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
              <div className="space-y-1.5">
                <div className="text-[10px] uppercase tracking-[0.2em] text-[#767676]">
                  Shipping Destination
                </div>
                <p className="font-semibold text-black">{confirmedOrder.shipping_name}</p>
                <p className="text-[#4A4A4A]">{confirmedOrder.shipping_address}</p>
                <p className="text-[#4A4A4A]">
                  {confirmedOrder.shipping_city}
                  {confirmedOrder.shipping_postal_code ? `, ${confirmedOrder.shipping_postal_code}` : ""}
                </p>
                {confirmedOrder.shipping_phone && (
                  <p className="text-[#767676]">{confirmedOrder.shipping_phone}</p>
                )}
                {confirmedOrder.gift_wrap && (
                  <p className="text-[#4A4A4A]">Signature gift box included</p>
                )}
                {confirmedOrder.gift_message && (
                  <p className="italic text-[#666666]">“{confirmedOrder.gift_message}”</p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="text-[10px] uppercase tracking-[0.2em] text-[#767676]">Session &amp; Outcome Link</div>
                {confirmedOrder.mode === "backend" ? (
                  <p className="text-[#4A4A4A]">The store recorded the purchase outcome for the linked session.</p>
                ) : (
                  <p className="text-[#4A4A4A]">No session outcome was recorded for this demo preview.</p>
                )}
              </div>
            </div>

            <div className="border-t border-[#E5E5E5] pt-6 space-y-3">
              <div className="text-[10px] uppercase tracking-[0.2em] text-[#767676]">
                Items Ordered
              </div>
              {confirmedOrder.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between text-xs py-2 border-b border-[#EFEFEF] last:border-b-0"
                >
                  <div>
                    <span className="font-medium uppercase tracking-[0.06em]">{item.product_name}</span>
                    <span className="text-[#767676] ml-2">× {item.quantity}</span>
                    {item.custom_note && <p className="mt-1 text-[10px] text-[#767676]">{item.custom_note}</p>}
                  </div>
                  <span className="font-medium tabular-nums">${item.subtotal}</span>
                </div>
              ))}
              {Number(confirmedOrder.discount_amount ?? 0) > 0 && (
                <div className="space-y-1 pt-3 text-xs text-[#555555]">
                  <div className="flex justify-between"><span>Subtotal</span><span className="tabular-nums">${confirmedOrder.subtotal}</span></div>
                  <div className="flex justify-between text-black">
                    <span>Coupon {confirmedOrder.coupon_code}</span>
                    <span className="tabular-nums">−${confirmedOrder.discount_amount}</span>
                  </div>
                </div>
              )}
              <div className="flex items-center justify-between pt-3 text-sm font-semibold uppercase tracking-[0.12em]">
                <span>{confirmedOrder.mode === "backend" ? "Total Paid" : "Preview Total"}</span>
                <span className="tabular-nums">${confirmedOrder.total}</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 pt-2">
              <Link
                href="/account"
                className="px-7 py-3.5 bg-black text-white text-[11px] uppercase tracking-[0.2em] font-semibold hover:bg-[#222222] transition inline-flex items-center gap-2"
              >
                <span>View Order History</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/"
                className="px-7 py-3.5 border border-black text-black text-[11px] uppercase tracking-[0.2em] font-semibold hover:bg-black hover:text-white transition"
              >
                Continue Shopping
              </Link>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="max-w-lg mx-auto border border-[#E5E5E5] bg-[#FAFAFA] p-12 text-center space-y-5">
            <ShoppingBag className="w-8 h-8 mx-auto text-[#767676]" />
            <h1 className="text-2xl font-light uppercase tracking-[0.14em]">
              {authMode === "backend" && cartNotice?.startsWith("Loading")
                ? "LOADING ACCOUNT BAG"
                : authMode === "backend" && cartNotice
                  ? "ACCOUNT BAG UNAVAILABLE"
                  : "YOUR BAG IS EMPTY"}
            </h1>
            <p className="text-xs text-[#666666] leading-relaxed">
              {cartNotice ?? "Select an ABIR signature fragrance or holiday gift set before proceeding to checkout."}
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <Link
                href="/"
                className="px-7 py-3.5 bg-black text-white text-[11px] uppercase tracking-[0.2em] font-semibold hover:bg-[#222222] transition"
              >
                Explore Collection
              </Link>
              <button
                type="button"
                onClick={openBag}
                className="px-7 py-3.5 border border-black text-black text-[11px] uppercase tracking-[0.2em] font-semibold hover:bg-black hover:text-white transition"
              >
                Open Bag Drawer
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            {/* Shipping & Backend Order Submission */}
            <div className="lg:col-span-7 space-y-8">
              <div className="space-y-2 border-b border-[#E5E5E5] pb-5">
                <div className="text-[11px] uppercase tracking-[0.22em] text-[#767676]">
                  House of ABIR · Order Fulfillment
                </div>
                <h1 className="text-3xl font-light uppercase tracking-[0.12em]">
                  CHECKOUT
                </h1>
              </div>

              {!user && (
                <div className="border border-[#1D1D1D] bg-[#FAFAFA] p-5 space-y-3">
                  <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] font-semibold text-black">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Sign In Recommended for Backend Orders</span>
                  </div>
                  <p className="text-xs text-[#555555] leading-relaxed">
                    <code className="bg-white px-1 border border-[#E5E5E5]">POST /api/orders/checkout/</code> requires an authenticated JWT client session. Sign in to persist this order in Django, or submit a local preview order below.
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <Link
                      href="/sign-in"
                      className="px-5 py-2.5 bg-black text-white text-[10px] uppercase tracking-[0.18em] font-semibold hover:bg-[#222222] transition"
                    >
                      Sign In
                    </Link>
                    <Link
                      href="/sign-up"
                      className="px-5 py-2.5 border border-black text-black text-[10px] uppercase tracking-[0.18em] font-semibold hover:bg-black hover:text-white transition"
                    >
                      Create Account
                    </Link>
                  </div>
                </div>
              )}

              {errorMsg && (
                <div className="border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-900">
                  {errorMsg}
                </div>
              )}
              {errorMsg && authMode === "backend" && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={(e) => handlePlaceOrder(e, true)}
                  className="border border-[#777777] px-4 py-3 text-[10px] uppercase tracking-[0.16em] text-[#555555] hover:border-black hover:text-black disabled:opacity-50"
                >
                  Create local demo preview - does not submit or empty your account bag
                </button>
              )}

              <form onSubmit={(e) => handlePlaceOrder(e, false)} className="space-y-5">
                <div className="text-xs uppercase tracking-[0.18em] font-semibold text-black">
                  Shipping Address
                </div>

                <div>
                  <label className="block text-[10px] uppercase tracking-[0.18em] text-[#555555] mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={shippingName}
                    onChange={(e) => setShippingName(e.target.value)}
                    placeholder="Samira Bennani"
                    className="w-full px-4 py-3.5 border border-[#D4D4D4] text-sm outline-none focus:border-black transition"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.18em] text-[#555555] mb-1.5">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      value={shippingPhone}
                      onChange={(e) => setShippingPhone(e.target.value)}
                      placeholder="+212 6 00 00 00 00"
                      className="w-full px-4 py-3.5 border border-[#D4D4D4] text-sm outline-none focus:border-black transition"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.18em] text-[#555555] mb-1.5">
                      Postal Code
                    </label>
                    <input
                      type="text"
                      value={shippingPostalCode}
                      onChange={(e) => setShippingPostalCode(e.target.value)}
                      placeholder="20000"
                      className="w-full px-4 py-3.5 border border-[#D4D4D4] text-sm outline-none focus:border-black transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] uppercase tracking-[0.18em] text-[#555555] mb-1.5">
                    Street Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="14 Boulevard d'Anfa, Residence Le Parc"
                    className="w-full px-4 py-3.5 border border-[#D4D4D4] text-sm outline-none focus:border-black transition"
                  />
                </div>

                <div>
                  <label className="block text-[10px] uppercase tracking-[0.18em] text-[#555555] mb-1.5">
                    City *
                  </label>
                  <input
                    type="text"
                    required
                    value={shippingCity}
                    onChange={(e) => setShippingCity(e.target.value)}
                    placeholder="Casablanca"
                    className="w-full px-4 py-3.5 border border-[#D4D4D4] text-sm outline-none focus:border-black transition"
                  />
                </div>

                {/* Behavioral Session Metadata Sent With Checkout */}
                <div className="border border-[#E5E5E5] bg-[#FAFAFA] p-4 flex items-center gap-2 text-[11px] text-[#4A4A4A]">
                  <ShieldCheck className="w-4 h-4 text-black shrink-0" />
                  <span>
                    {session?.backendConnected
                      ? "Your active shopping session will be linked to this order."
                      : "Session tracking is unavailable; this order will not have session attribution."}
                  </span>
                </div>

                <div className="pt-2 space-y-3">
                  {authMode === "backend" && user ? (
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-4 bg-black text-white text-xs uppercase tracking-[0.22em] font-semibold hover:bg-[#222222] transition disabled:opacity-50"
                    >
                      {submitting ? "Processing Order..." : `Complete Order · $${payable.toFixed(2)}`}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={(e) => handlePlaceOrder(e, true)}
                      className="w-full py-4 bg-black text-white text-xs uppercase tracking-[0.22em] font-semibold hover:bg-[#222222] transition disabled:opacity-50"
                    >
                      {submitting ? "Creating Preview..." : `Place Demo Preview Order · $${subtotal}`}
                    </button>
                  )}
                </div>
              </form>
            </div>

            {/* Summary Column */}
            <div className="lg:col-span-5">
              <div className="border border-[#E5E5E5] bg-[#FAFAFA] p-7 space-y-6 sticky top-28">
                <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-4">
                  <h2 className="text-xs uppercase tracking-[0.2em] font-semibold">
                    Order Summary ({totalCount})
                  </h2>
                  <button
                    type="button"
                    onClick={openBag}
                    className="text-[11px] uppercase tracking-[0.14em] underline hover:text-black text-[#666666]"
                  >
                    Edit Bag
                  </button>
                </div>

                <div className="space-y-4 max-h-80 overflow-y-auto pr-1">
                  {items.map((item) => (
                    <div key={item.key} className="flex justify-between gap-4 text-xs">
                      <div className="space-y-0.5">
                        <div className="font-semibold uppercase tracking-[0.06em]">{item.name}</div>
                        <div className="text-[11px] text-[#767676]">{item.subtitle}</div>
                        {item.customNote && (
                          <div className="text-[10px] uppercase tracking-[0.1em] text-[#4A4A4A]">
                            {item.customNote}
                          </div>
                        )}
                        <div className="text-[11px] text-[#767676]">Qty: {item.quantity}</div>
                      </div>
                      <div className="font-medium tabular-nums">
                        ${(item.price * item.quantity).toFixed(2)}
                      </div>
                    </div>
                  ))}
                </div>

                {(giftWrap || giftMessage) && (
                  <div className="border-t border-[#E5E5E5] pt-4 text-[11px] text-[#4A4A4A] space-y-1">
                    {giftWrap && (
                      <div className="flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-black" />
                        <span>ABIR Holiday Signature Gift Box Included</span>
                      </div>
                    )}
                    {giftMessage && (
                      <div className="italic text-[#666666]">“{giftMessage}”</div>
                    )}
                  </div>
                )}

                <form
                  className="border-t border-[#E5E5E5] pt-4 space-y-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void applyCoupon(couponInput);
                  }}
                >
                  <label htmlFor="coupon-code" className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-[#555555]">
                    <Tag className="w-3.5 h-3.5" />
                    Coupon code
                  </label>
                  <div className="flex">
                    <input
                      id="coupon-code"
                      type="text"
                      value={couponInput}
                      onChange={(event) => {
                        setCouponInput(event.target.value);
                        if (appliedCoupon) setAppliedCoupon(null);
                      }}
                      placeholder="ABIR-XXXXXX"
                      maxLength={20}
                      autoComplete="off"
                      className="min-w-0 flex-1 border border-[#D4D4D4] bg-white px-3 py-2.5 font-mono text-xs uppercase tracking-[0.12em] outline-none focus:border-black"
                    />
                    <button
                      type="submit"
                      disabled={couponChecking || !couponInput.trim()}
                      className="border border-l-0 border-black bg-black px-4 text-[10px] uppercase tracking-[0.16em] text-white disabled:opacity-40"
                    >
                      {couponChecking ? "Checking…" : appliedCoupon ? "Applied" : "Apply"}
                    </button>
                  </div>
                  {appliedCoupon && (
                    <p role="status" className="flex items-center gap-1.5 text-[11px] text-black">
                      <Check className="w-3.5 h-3.5" />
                      {appliedCoupon.percent_off}% off applied
                      <button
                        type="button"
                        onClick={() => setAppliedCoupon(null)}
                        className="ml-auto text-[10px] uppercase tracking-[0.14em] text-[#767676] underline hover:text-black"
                      >
                        Remove
                      </button>
                    </p>
                  )}
                  {couponMsg && <p role="status" className="text-[11px] text-red-800">{couponMsg}</p>}
                </form>

                <div className="border-t border-[#E5E5E5] pt-4 space-y-2 text-xs">
                  <div className="flex justify-between text-[#555555]">
                    <span>Subtotal</span>
                    <span className="tabular-nums">${subtotal.toFixed(2)}</span>
                  </div>
                  {appliedCoupon && (
                    <div className="flex justify-between text-black">
                      <span>Coupon {appliedCoupon.code} (−{appliedCoupon.percent_off}%)</span>
                      <span className="tabular-nums">−${discount.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#555555]">
                    <span className="inline-flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5" />
                      Complimentary Delivery
                    </span>
                    <span>$0.00</span>
                  </div>
                  <div className="flex justify-between pt-3 border-t border-[#E5E5E5] text-sm font-semibold uppercase tracking-[0.14em]">
                    <span>Total</span>
                    <span className="tabular-nums">${payable.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <AbirFooter />
      <AbirOverlays />
    </div>
  );
}
