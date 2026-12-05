"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, RotateCcw, Plus } from "lucide-react";
import { ABIR_PRODUCTS, type AbirProduct } from "@/data/abirCatalog";
import { toStorefrontProduct, type BackendProductRow } from "@/data/catalogAdapter";
import { AbirHeader } from "@/components/AbirHeader";
import { AbirFooter } from "@/components/AbirFooter";
import { AbirOverlays } from "@/components/AbirOverlays";
import { StudioFlaconSvg } from "@/components/AbirVisuals";
import { ScrollReveal } from "@/components/ScrollMotion";
import { useCart } from "@/context/CartContext";

export default function GiftFinderPage() {
  const { addItem } = useCart();
  const [catalogProducts, setCatalogProducts] = useState<AbirProduct[]>([]);
  const [catalogSource, setCatalogSource] = useState<"loading" | "backend" | "demo">("loading");
  const [recipient, setRecipient] = useState<"For Her" | "For Him" | "For Anyone" | null>(null);
  const [mood, setMood] = useState<string | null>(null);
  const [maxBudget, setMaxBudget] = useState<number>(400);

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

  const matches = catalogProducts.filter((p) => {
    const recOk = !recipient || recipient === "For Anyone" || p.recipientTag === recipient || p.recipientTag === "For Anyone";
    const moodOk = !mood || p.moodTag === mood;
    const budgetOk = p.price <= maxBudget;
    return recOk && moodOk && budgetOk;
  }).slice(0, 4);

  const finalList = matches.slice(0, 4);

  return (
    <div className="min-h-screen bg-white text-[#1D1D1D]">
      <AbirHeader activeSubNav="finder" />

      <main className="max-w-5xl mx-auto px-6 py-14 space-y-14">
        <div className="text-center space-y-3">
          <div className="text-[11px] uppercase tracking-[0.22em] text-[#666666]">
            House of ABIR · Guided Consultation
          </div>
          <h1 className="text-3xl sm:text-4xl font-light uppercase tracking-[0.14em] text-black">
            FIND THE PERFECT GIFT
          </h1>
          <p className="text-sm text-[#555555] max-w-xl mx-auto">
            Select recipient, olfactory character, and budget to receive curated ABIR fragrance and coffret recommendations.
          </p>
        </div>

        {/* 3 Clean Filter Steps */}
        <div className="border border-[#E5E5E5] bg-[#FAFAFA] p-6 sm:p-10 space-y-8">
          {/* Step 1 */}
          <div className="space-y-3">
            <div className="text-[11px] uppercase tracking-[0.18em] font-semibold">
              01 · Who is this creation for?
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(["For Her", "For Him", "For Anyone"] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setRecipient(r)}
                  className={`py-3.5 px-4 text-xs uppercase tracking-[0.16em] border transition ${
                    recipient === r
                      ? "bg-black text-white border-black font-medium"
                      : "bg-white border-[#DCDCDC] hover:border-black"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {/* Step 2 */}
          <div className="space-y-3">
            <div className="text-[11px] uppercase tracking-[0.18em] font-semibold">
              02 · Choose an Olfactory Signature
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {["Floral", "Woody & Oud", "Fresh & Citrus", "Ambery"].map((m) => (
                <button
                  key={m}
                  onClick={() => setMood(m)}
                  className={`py-3.5 px-4 text-xs uppercase tracking-[0.12em] border transition ${
                    mood === m
                      ? "bg-black text-white border-black font-medium"
                      : "bg-white border-[#DCDCDC] hover:border-black"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* Step 3 */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.18em] font-semibold">
              <span>03 · Preferred Budget Ceiling</span>
              <span>Up to ${maxBudget}</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Under $180", val: 180 },
                { label: "Under $250", val: 250 },
                { label: "All Coffrets ($400)", val: 400 },
              ].map((b) => (
                <button
                  key={b.val}
                  onClick={() => setMaxBudget(b.val)}
                  className={`py-3 px-3 text-xs uppercase tracking-[0.12em] border transition ${
                    maxBudget === b.val
                      ? "bg-black text-white border-black font-medium"
                      : "bg-white border-[#DCDCDC] hover:border-black"
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              onClick={() => {
                setRecipient(null);
                setMood(null);
                setMaxBudget(400);
              }}
              className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-[#666666] hover:text-black"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Selection</span>
            </button>
          </div>
        </div>

        {/* Curated Results */}
        <section className="space-y-6">
          {catalogSource === "loading" && <p className="text-center text-xs text-[#767676]">Loading the live catalog...</p>}
          {catalogSource === "demo" && <p role="status" className="text-center text-[10px] uppercase tracking-[0.14em] text-[#8A5B24]">Demo catalog - backend unavailable; price and stock are not live</p>}
          <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-3">
            <h2 className="text-sm uppercase tracking-[0.18em] font-semibold">
              Recommended ABIR Creations ({finalList.length})
            </h2>
            <Link
              href="/"
              className="text-xs uppercase tracking-[0.14em] underline flex items-center gap-1"
            >
              <span>Full Selection</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {finalList.map((p, idx) => (
              <ScrollReveal key={p.id} variant="fade-up" delayMs={idx * 90} className="h-full">
                <div className="h-full border border-[#ECECEC] bg-[#FAFAFA] p-5 flex flex-col justify-between space-y-4">
                  <Link href={`/product/${p.id}`} className="block overflow-hidden">
                    {p.studioImage || p.editorialImage ? (
                      <div className="relative aspect-[4/4.2] w-full bg-[#EFEFEF] overflow-hidden">
                        <Image
                          src={p.studioImage ?? p.editorialImage ?? ""}
                          alt={p.name}
                          fill
                          sizes="(max-width: 768px) 50vw, 25vw"
                          className="object-cover object-center hover:scale-105 transition-transform"
                        />
                      </div>
                    ) : (
                      <div className="py-4 flex justify-center">
                        <StudioFlaconSvg
                          silhouette={p.silhouette}
                          name={p.name}
                          liquidColor={p.liquidColor}
                          accentColor={p.accentColor}
                          className="w-36 h-44 hover:scale-105 transition-transform"
                        />
                      </div>
                    )}
                  </Link>
                  <div className="space-y-2">
                    <Link href={`/product/${p.id}`} className="block">
                      <h3 className="text-xs font-semibold uppercase tracking-wider">
                        {p.name}
                      </h3>
                      <p className="text-[10px] uppercase text-[#666666] mt-0.5 truncate">
                        {p.subtitle}
                      </p>
                      <div className="text-xs font-medium mt-1">${p.price}</div>
                    </Link>
                    <button
                      onClick={() => {
                        const def = p.sizes[p.sizes.length - 1] ?? p.sizes[0];
                        addItem({
                          key: `${p.id}-${def.label}`,
                          id: p.id,
                          backendProductId: p.backendId,
                          name: p.name,
                          subtitle: `${def.label} · ${p.subtitle}`,
                          price: def.price,
                        });
                      }}
                      className="w-full py-2.5 bg-black text-white text-[11px] uppercase tracking-[0.18em] hover:bg-[#222222] transition flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add to Bag</span>
                    </button>
                  </div>
                </div>
              </ScrollReveal>
            ))}
          </div>
          {catalogSource !== "loading" && finalList.length === 0 && (
            <p className="py-12 text-center text-xs text-[#767676]">No creations match these preferences and budget.</p>
          )}
        </section>
      </main>

      <AbirFooter breadcrumbLabel="Find the Perfect Gift" />
      <AbirOverlays />
    </div>
  );
}
