"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { X, Plus, Minus, Trash2, Search } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useTracking } from "@/context/TrackingContext";
import { useOffer } from "@/context/OfferContext";
import { ABIR_PRODUCTS, type AbirProduct } from "@/data/abirCatalog";
import { toStorefrontProduct, type BackendProductRow } from "@/data/catalogAdapter";
import { StudioFlaconSvg } from "@/components/AbirVisuals";

export function AbirOverlays() {
  const {
    items,
    wishlistIds,
    isBagOpen,
    isWishlistOpen,
    isSearchOpen,
    giftWrap,
    giftMessage,
    closeBag,
    closeWishlist,
    closeSearch,
    updateQty,
    removeItem,
    addItem,
    toggleWishlist,
    setGiftWrap,
    setGiftMessage,
    cartNotice,
    subtotal,
  } = useCart();
  const { trackEvent } = useTracking();
  const { offer } = useOffer();

  const [sampleChoice, setSampleChoice] = useState("ABIR N°1 · 2 ML");
  const [query, setQuery] = useState("");
  const lastTrackedQueryRef = useRef("");
  const [catalogProducts, setCatalogProducts] = useState<AbirProduct[]>([]);
  const [catalogSource, setCatalogSource] = useState<"loading" | "backend" | "demo">("loading");

  useEffect(() => {
    let active = true;
    fetch("/api/catalog/products", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!active || !data) throw new Error("Catalog unavailable");
        const rows: BackendProductRow[] = Array.isArray(data)
          ? data
          : Array.isArray(data.results)
            ? data.results
            : [];
        setCatalogProducts(rows.map(toStorefrontProduct));
        setCatalogSource("backend");
      })
      .catch(() => {
        if (!active) return;
        setCatalogProducts(ABIR_PRODUCTS);
        setCatalogSource("demo");
      });
    return () => {
      active = false;
    };
  }, []);

  const recordSearchSubmission = () => {
    const trimmed = query.trim();
    if (!trimmed || trimmed === lastTrackedQueryRef.current) return;
    lastTrackedQueryRef.current = trimmed;
    trackEvent({
      event_type: "SEARCH",
      page_type: "SEARCH",
      page_path: "/search",
    });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    recordSearchSubmission();
  };

  const searchResults = query.trim()
    ? catalogProducts.filter((p) => {
        const q = query.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.subtitle.toLowerCase().includes(q) ||
          p.moodTag.toLowerCase().includes(q) ||
          p.fragrance_family.toLowerCase().includes(q) ||
          p.concentration.toLowerCase().includes(q) ||
          p.gender.toLowerCase().includes(q)
        );
      })
    : catalogProducts.slice(0, 4);

  const wishlistProducts = catalogProducts.filter((p) =>
    wishlistIds.includes(p.id)
  );

  return (
    <>
      {/* Full-Width Minimalist Search Overlay */}
      {isSearchOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]">
          <div className="bg-white border-b border-[#E5E5E5] px-6 sm:px-12 py-8 shadow-xl">
            <div className="max-w-5xl mx-auto space-y-6">
              <form onSubmit={handleSearchSubmit} className="flex items-center gap-4 border-b border-black pb-3">
                <Search className="w-5 h-5 stroke-[1.5]" />
                <input
                  autoFocus
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="SEARCH ABIR FRAGRANCES, OUD, CANDLES OR NOTES..."
                  className="flex-1 text-sm uppercase tracking-[0.14em] outline-none placeholder:text-[#999999]"
                />
                {query.trim() && (
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-black text-white text-[10px] uppercase tracking-[0.18em] font-semibold hover:bg-[#222222] transition"
                  >
                    Search
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeSearch}
                  aria-label="Close search"
                  className="p-1.5 hover:opacity-60"
                >
                  <X className="w-5 h-5 stroke-[1.5]" />
                </button>
              </form>

              <div className="space-y-3">
                <div className="text-[11px] uppercase tracking-[0.2em] text-[#767676]">
                  {query.trim() ? "Matching Creations" : "Suggested Holiday Gifts"}
                </div>
                {catalogSource === "loading" && <p className="text-xs text-[#767676]">Loading the live catalog...</p>}
                {catalogSource === "demo" && <p role="status" className="text-[10px] uppercase tracking-[0.14em] text-[#8A5B24]">Demo catalog - backend unavailable</p>}
                {catalogSource === "backend" && searchResults.length === 0 && <p className="text-xs text-[#767676]">No products match this search.</p>}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {searchResults.map((p) => (
                    <Link
                      key={p.id}
                      href={`/product/${p.id}`}
                      onClick={() => {
                        recordSearchSubmission();
                        closeSearch();
                      }}
                      className="group border border-[#EEEEEE] bg-[#FAFAFA] hover:border-black transition flex flex-col justify-between overflow-hidden"
                    >
                      {p.studioImage || p.editorialImage ? (
                        <div className="relative aspect-[4/4.2] w-full bg-[#EFEFEF]">
                          <Image
                            src={p.studioImage ?? p.editorialImage ?? ""}
                            alt={p.name}
                            fill
                            sizes="240px"
                            className="object-cover object-center"
                          />
                        </div>
                      ) : (
                        <div className="flex justify-center py-4">
                          <StudioFlaconSvg
                            silhouette={p.silhouette}
                            name={p.name}
                            liquidColor={p.liquidColor}
                            accentColor={p.accentColor}
                            className="w-24 h-28"
                          />
                        </div>
                      )}
                      <div className="p-3.5 border-t border-[#EAEAEA] bg-white">
                        <div className="text-xs font-semibold uppercase tracking-wider truncate">
                          {p.name}
                        </div>
                        <div className="text-[11px] text-[#666666] mt-0.5">
                          ${p.price}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Wishlist Drawer */}
      {isWishlistOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45">
          <div className="w-full max-w-md h-full bg-white text-black flex flex-col shadow-2xl">
            <div className="px-7 py-6 border-b border-[#EAEAEA] flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-[0.22em] text-[#767676]">
                  ABIR
                </p>
                <h2 className="text-base uppercase tracking-[0.16em] font-medium">
                  Saved Selection ({wishlistProducts.length})
                </h2>
              </div>
              <button
                onClick={closeWishlist}
                aria-label="Close wishlist"
                className="p-2 hover:opacity-60"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {wishlistProducts.length === 0 ? (
                <div className="py-16 text-center text-xs uppercase tracking-[0.16em] text-[#767676]">
                  No items saved yet.
                </div>
              ) : (
                wishlistProducts.map((p) => (
                  <div
                    key={p.id}
                    className="border border-[#EAEAEA] p-4 flex gap-4 items-center"
                  >
                    {p.studioImage || p.editorialImage ? (
                      <div className="relative w-16 h-20 shrink-0 bg-[#EFEFEF] overflow-hidden">
                        <Image
                          src={p.studioImage ?? p.editorialImage ?? ""}
                          alt={p.name}
                          fill
                          sizes="64px"
                          className="object-cover object-center"
                        />
                      </div>
                    ) : (
                      <StudioFlaconSvg
                        silhouette={p.silhouette}
                        name={p.name}
                        liquidColor={p.liquidColor}
                        accentColor={p.accentColor}
                        className="w-16 h-20 shrink-0"
                      />
                    )}
                    <div className="flex-1 min-w-0 space-y-1">
                      <Link
                        href={`/product/${p.id}`}
                        onClick={closeWishlist}
                        className="text-xs font-semibold uppercase tracking-wider block truncate hover:underline"
                      >
                        {p.name}
                      </Link>
                      <div className="text-[11px] text-[#666666]">${p.price}</div>
                      <div className="flex items-center gap-3 pt-1">
                        <button
                          onClick={() => {
                            addItem({
                              key: `${p.id}-${p.sizes[p.sizes.length - 1].label}`,
                              id: p.id,
                              backendProductId: p.backendId,
                              name: p.name,
                              subtitle: `${p.sizes[p.sizes.length - 1].label} · ${p.subtitle}`,
                              price: p.sizes[p.sizes.length - 1].price,
                            });
                            closeWishlist();
                          }}
                          className="text-[11px] uppercase tracking-[0.14em] underline font-medium"
                        >
                          Move to Bag
                        </button>
                        <button
                          onClick={() => toggleWishlist(p.id)}
                          className="text-[11px] uppercase tracking-[0.14em] text-[#767676] hover:text-black"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Shopping Bag Drawer */}
      {isBagOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45">
          <div className="w-full max-w-md h-full bg-white text-black flex flex-col shadow-2xl">
            <div className="px-7 py-6 border-b border-[#EAEAEA] flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-[0.22em] text-[#767676]">
                  House of ABIR
                </p>
                <h2 className="text-base uppercase tracking-[0.16em] font-medium">
                  Shopping Bag
                </h2>
              </div>
              <button
                onClick={closeBag}
                aria-label="Close shopping bag"
                className="p-2 hover:opacity-60"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-7 py-6 space-y-5">
              {cartNotice && (
                <p role="status" className="border border-[#E5E5E5] bg-[#FAFAFA] p-3 text-[11px] text-[#555555]">
                  {cartNotice}
                </p>
              )}
              {items.length === 0 ? (
                <div className="py-16 text-center text-xs uppercase tracking-[0.18em] text-[#767676]">
                  Your shopping bag is currently empty.
                </div>
              ) : (
                items.map((item) => (
                  <div
                    key={item.key}
                    className="border-b border-[#EEEEEE] pb-5 flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="text-xs font-semibold uppercase tracking-wider">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-[#666666] uppercase">
                        {item.subtitle}
                      </div>
                      {item.customNote && (
                        <div className="text-[11px] text-[#4A4A4A] italic pt-0.5">
                          {item.customNote}
                        </div>
                      )}
                      <div className="flex items-center gap-2 pt-2">
                        <button
                          onClick={() => updateQty(item.key, -1)}
                          className="w-6 h-6 border border-[#D4D4D4] flex items-center justify-center hover:border-black"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-xs w-5 text-center tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateQty(item.key, 1)}
                          className="w-6 h-6 border border-[#D4D4D4] flex items-center justify-center hover:border-black"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col items-end justify-between gap-6">
                      <button
                        onClick={() => removeItem(item.key)}
                        aria-label="Remove item"
                        className="text-[#767676] hover:text-black"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <div className="text-xs font-semibold tabular-nums">
                        ${item.price * item.quantity}
                      </div>
                    </div>
                  </div>
                ))
              )}

              {/* Complimentary Samples */}
              <div className="border border-[#EAEAEA] bg-[#FAFAFA] p-4 space-y-2">
                <div className="text-[11px] uppercase tracking-[0.16em] font-semibold">
                  Complimentary Fragrance Sample
                </div>
                <p className="text-[11px] text-[#666666]">
                  Included with every ABIR holiday order.
                </p>
                <select
                  value={sampleChoice}
                  onChange={(e) => setSampleChoice(e.target.value)}
                  className="w-full text-[11px] uppercase tracking-wider px-3 py-2 border border-[#D4D4D4] bg-white outline-none"
                >
                  <option>ABIR N°1 · 2 ML</option>
                  <option>NOIR DE ABIR L’EXCLUSIF · 2 ML</option>
                  <option>ABIR – ST. MORITZ · 2 ML</option>
                  <option>ABIR OUD ROYAL · 2 ML</option>
                </select>
              </div>

              {/* Art of Wrapping */}
              <div className="border border-[#EAEAEA] p-4 space-y-3">
                <label className="flex items-center justify-between text-[11px] uppercase tracking-[0.14em] font-semibold cursor-pointer">
                  <span>Holiday White Silk Ribbon &amp; Gold Box</span>
                  <input
                    type="checkbox"
                    checked={giftWrap}
                    onChange={(e) => setGiftWrap(e.target.checked)}
                    className="accent-black"
                  />
                </label>
                <input
                  type="text"
                  value={giftMessage}
                  maxLength={200}
                  onChange={(e) => setGiftMessage(e.target.value)}
                  placeholder="ADD A PERSONAL GIFT MESSAGE..."
                  className="w-full text-[11px] px-3 py-2 border border-[#D4D4D4] outline-none placeholder:text-[#999999]"
                />
              </div>
            </div>

            <div className="px-7 py-6 border-t border-[#EAEAEA] space-y-3 bg-[#FAFAFA]">
              <div className="flex items-center justify-between text-xs uppercase tracking-[0.14em]">
                <span className="text-[#666666]">Complimentary Shipping</span>
                <span className="font-semibold">FREE</span>
              </div>
              {offer && (
                <div className="flex items-center justify-between border border-black bg-white px-3 py-2 text-[11px]">
                  <span className="font-mono tracking-[0.12em]">{offer.code}</span>
                  <span className="uppercase tracking-[0.14em]">{offer.percent_off}% off at checkout</span>
                </div>
              )}
              <div className="flex items-center justify-between text-sm uppercase tracking-[0.14em] font-semibold">
                <span>Subtotal</span>
                <span className="tabular-nums">${subtotal}</span>
              </div>
              {items.length === 0 ? (
                <button
                  disabled
                  className="w-full py-4 bg-black text-white text-xs uppercase tracking-[0.2em] font-semibold opacity-40"
                >
                  Checkout · ${subtotal}
                </button>
              ) : (
                <Link
                  href="/checkout"
                  onClick={closeBag}
                  className="block w-full py-4 bg-black text-white text-center text-xs uppercase tracking-[0.2em] font-semibold hover:bg-[#222222] transition"
                >
                  Checkout · ${subtotal}
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
