"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Plus, Star, Check, Sparkles } from "lucide-react";
import {
  ABIR_PRODUCTS,
  AbirCategory,
  AbirProduct,
  HOLIDAY_CATEGORIES,
} from "@/data/abirCatalog";
import { AbirHeader } from "@/components/AbirHeader";
import { AbirFooter } from "@/components/AbirFooter";
import { AbirOverlays } from "@/components/AbirOverlays";
import { EditorialSnowScene, StudioFlaconSvg, WinterHeroCanvas } from "@/components/AbirVisuals";
import { ParallaxFrame, ScrollReveal } from "@/components/ScrollMotion";
import { useCart } from "@/context/CartContext";

function StandardProductCard({
  product,
  delayMs = 0,
}: {
  product: AbirProduct;
  delayMs?: number;
}) {
  const { addItem, wishlistIds, toggleWishlist } = useCart();
  const [justAdded, setJustAdded] = useState(false);
  const isWished = wishlistIds.includes(product.id);

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const defaultSize = product.sizes[product.sizes.length - 1] ?? product.sizes[0];
    addItem({
      key: `${product.id}-${defaultSize.label}`,
      id: product.id,
      name: product.name,
      subtitle: `${defaultSize.label} · ${product.subtitle}`,
      price: defaultSize.price,
    });
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <ScrollReveal variant="fade-up" delayMs={delayMs} durationMs={780} className="h-full">
      <div className="group h-full bg-[#F4F4F4] flex flex-col justify-between relative overflow-hidden">
        {/* Top-Right Quick Actions */}
        <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5 opacity-85 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              toggleWishlist(product.id);
            }}
            aria-label="Toggle wishlist"
            className="w-8 h-8 bg-white/90 text-black border border-[#E5E5E5] flex items-center justify-center hover:border-black transition"
          >
            <Star
              className={`w-3.5 h-3.5 ${
                isWished ? "fill-black text-black" : "text-black"
              }`}
            />
          </button>
          <button
            onClick={handleQuickAdd}
            aria-label={`Quick add ${product.name}`}
            className="w-8 h-8 bg-white/90 text-black border border-[#E5E5E5] flex items-center justify-center hover:bg-black hover:text-white hover:border-black transition"
          >
            {justAdded ? <Check className="w-3.5 h-3.5" /> : <Plus strokeWidth={1.75} className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Product Visual */}
        <Link
          href={`/product/${product.id}`}
          className="flex-1 flex items-center justify-center overflow-hidden"
        >
          {product.studioImage ? (
            <div className="relative w-full aspect-[4/4.25] overflow-hidden bg-[#EFEFEF]">
              <Image
                src={product.studioImage}
                alt={product.name}
                fill
                sizes="(max-width: 768px) 50vw, 25vw"
                className="object-cover object-center group-hover:scale-[1.03] transition-transform duration-500"
              />
            </div>
          ) : (
            <div className="pt-10 pb-6 px-6 flex items-center justify-center">
              <StudioFlaconSvg
                silhouette={product.silhouette}
                name={product.name}
                liquidColor={product.liquidColor}
                accentColor={product.accentColor}
                className="w-40 h-48 sm:w-44 sm:h-52 group-hover:scale-[1.03] transition-transform duration-500"
              />
            </div>
          )}
        </Link>

        {/* Bottom Left-Aligned Metadata */}
        <Link href={`/product/${product.id}`} className="px-5 pb-5 pt-3 block bg-[#F8F8F8]">
          <h3 className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.06em] text-[#111111]">
            {product.name}
          </h3>
          <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.06em] text-[#666666] mt-0.5 truncate">
            {product.subtitle}
          </p>
          <div className="text-xs text-[#111111] mt-1 tabular-nums">
            ${product.price}
          </div>
        </Link>
      </div>
    </ScrollReveal>
  );
}

function LargeFeatureCard({ product }: { product: AbirProduct }) {
  const { addItem } = useCart();

  return (
    <ScrollReveal
      variant="fade-scale"
      durationMs={900}
      className="lg:col-span-2 lg:row-span-2 h-full"
    >
      <div className="group relative h-full min-h-[520px] sm:min-h-[680px] overflow-hidden">
        <Link href={`/product/${product.id}`} className="block w-full h-full">
          <ParallaxFrame speed={0.09} baseScale={1.05} className="w-full h-full">
            <EditorialSnowScene
              imageSrc={product.editorialImage}
              tint={product.winterSceneTint ?? "sky"}
              silhouette={product.silhouette}
              name={product.name}
              liquidColor={product.liquidColor}
              accentColor={product.accentColor}
            />
          </ParallaxFrame>
        </Link>

        {/* Top-Left Overlay Metadata */}
        <Link
          href={`/product/${product.id}`}
          className="absolute top-6 left-6 z-10 max-w-xs block"
        >
          <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[#111111]">
            {product.name}
          </div>
          <div className="text-[11px] uppercase tracking-[0.06em] text-[#4A4A4A] mt-0.5">
            {product.subtitle}
          </div>
          <div className="text-xs text-[#111111] mt-1 tabular-nums">
            ${product.price}
          </div>
        </Link>

        {/* Top-Right Minimal Plus Action */}
        <button
          onClick={() => {
            const defaultSize = product.sizes[product.sizes.length - 1] ?? product.sizes[0];
            addItem({
              key: `${product.id}-${defaultSize.label}`,
              id: product.id,
              name: product.name,
              subtitle: `${defaultSize.label} · ${product.subtitle}`,
              price: defaultSize.price,
            });
          }}
          aria-label={`Quick add ${product.name}`}
          className="absolute top-5 right-5 z-10 w-9 h-9 bg-white/85 text-black backdrop-blur-xs border border-[#DCDCDC] flex items-center justify-center hover:bg-black hover:text-white hover:border-black transition"
        >
          <Plus strokeWidth={1.75} className="w-4 h-4" />
        </button>
      </div>
    </ScrollReveal>
  );
}

export default function AbirHolidaySelectionPage() {
  const [activeCategory, setActiveCategory] = useState<AbirCategory | "ALL">("FRAGRANCE");

  const stMoritz = ABIR_PRODUCTS[0];
  const noirCoffret = ABIR_PRODUCTS[6];
  const block1Small = ABIR_PRODUCTS.slice(1, 5);
  const block2Row = ABIR_PRODUCTS.slice(8, 12);
  const abirNo1 = ABIR_PRODUCTS[5];
  const block3Small = [
    ABIR_PRODUCTS[12],
    ABIR_PRODUCTS[13],
    ABIR_PRODUCTS[14],
    ABIR_PRODUCTS[15],
  ];
  const noirExclusif = ABIR_PRODUCTS[7];

  const filteredProducts =
    activeCategory === "ALL"
      ? ABIR_PRODUCTS
      : ABIR_PRODUCTS.filter((p) => p.category === activeCategory);

  const selectCategoryAndScroll = (cat: AbirCategory) => {
    setActiveCategory(cat);
    const el = document.getElementById("fragrance-grid");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div id="top" className="min-h-screen bg-white text-[#1D1D1D]">
      {/* Top Overlay Header + Full-Bleed Alpine Winter Hero + Floating Sticky Sub-Nav */}
      <div className="relative">
        <WinterHeroCanvas />
        <AbirHeader activeSubNav="selection" overlayOnHero />
      </div>

      {/* Category Tabs & Display Headline */}
      <ScrollReveal variant="fade-up" durationMs={850}>
        <section className="bg-white pt-10 pb-10 px-6 text-center">
          <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-9 text-[11px] uppercase tracking-[0.14em]">
            {(
              ["FRAGRANCE", "OUD & EXTRAITS", "HOME & CANDLES", "HOLIDAY SETS"] as AbirCategory[]
            ).map((cat) => {
              const isActive = activeCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`pb-1 transition border-b ${
                    isActive
                      ? "font-semibold text-black border-black"
                      : "text-[#666666] border-transparent hover:text-black"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
            <button
              onClick={() => setActiveCategory("ALL")}
              className={`pb-1 transition border-b ${
                activeCategory === "ALL"
                  ? "font-semibold text-black border-black"
                  : "text-[#666666] border-transparent hover:text-black"
              }`}
            >
              VIEW ALL (16)
            </button>
          </div>

          <h1 className="mt-10 text-3xl sm:text-[42px] font-light uppercase tracking-[0.12em] leading-[1.15] text-black max-w-[712px] mx-auto">
            THE HOLIDAY
            <span className="block">SELECTION</span>
          </h1>
        </section>
      </ScrollReveal>

      {/* Narrow 2-Up Editorial Feature Row */}
      <section id="seasonal-story" className="max-w-[820px] mx-auto px-4 pb-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[stMoritz, noirCoffret].map((item, idx) => (
            <ScrollReveal key={item.id} variant="fade-up" delayMs={idx * 150} durationMs={850}>
              <Link
                href={`/product/${item.id}`}
                className="group flex flex-col space-y-3"
              >
                <div className="space-y-0.5 sm:min-h-[68px] flex flex-col justify-end">
                  {item.badge && (
                    <div className="text-[10px] uppercase tracking-[0.14em] text-[#555555]">
                      {item.badge}
                    </div>
                  )}
                  <h2 className="text-base sm:text-lg font-normal uppercase tracking-[0.06em] text-black leading-snug">
                    {item.name}
                  </h2>
                </div>
                <div className="aspect-[4/5] w-full overflow-hidden border border-[#F0F0F0]">
                  <EditorialSnowScene
                    imageSrc={item.featureCardImage}
                    tint={item.id === stMoritz.id ? "sky" : "midnight"}
                    silhouette={item.silhouette}
                    name={item.name}
                    liquidColor={item.liquidColor}
                    accentColor={item.accentColor}
                  />
                </div>
                <span className="inline-block text-[11px] uppercase tracking-[0.14em] border-b border-black pb-0.5 group-hover:opacity-65 transition">
                  Shop Now
                </span>
              </Link>
            </ScrollReveal>
          ))}
        </div>
      </section>

      {/* Asymmetric Full-Bleed Showcase Grid */}
      <section id="fragrance-grid" className="max-w-[1440px] mx-auto px-2 space-y-2 pb-16">
        {activeCategory === "FRAGRANCE" || activeCategory === "ALL" ? (
          <>
            {/* Block 1: Large Left 2x2 + Right 2x2 Studio Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              <LargeFeatureCard product={stMoritz} />
              {block1Small.map((product, idx) => (
                <StandardProductCard key={product.id} product={product} delayMs={idx * 85} />
              ))}
            </div>

            {/* Block 2: Full 4-Column Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              {block2Row.map((product, idx) => (
                <StandardProductCard key={product.id} product={product} delayMs={idx * 85} />
              ))}
            </div>

            {/* Block 3: Left 2x2 Studio Cards + Right Large 2x2 Lifestyle Tile */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              {block3Small.map((product, idx) => (
                <StandardProductCard key={product.id} product={product} delayMs={idx * 85} />
              ))}
              <LargeFeatureCard product={abirNo1} />
            </div>

            {/* Block 4: Final Showcase Row featuring Noir Exclusif */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              <LargeFeatureCard product={noirExclusif} />
              {ABIR_PRODUCTS.slice(0, 4).map((product, idx) => (
                <StandardProductCard
                  key={`${product.id}-encore`}
                  product={product}
                  delayMs={idx * 85}
                />
              ))}
            </div>
          </>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {filteredProducts.map((product, idx) =>
              product.isLargeFeature ? (
                <LargeFeatureCard key={product.id} product={product} />
              ) : (
                <StandardProductCard
                  key={product.id}
                  product={product}
                  delayMs={(idx % 4) * 85}
                />
              )
            )}
          </div>
        )}
      </section>

      {/* The Art of Wrapping Editorial Band */}
      <section id="art-of-wrapping" className="border-y border-[#ECECEC] bg-[#FAFAFA] overflow-hidden">
        <div className="max-w-5xl mx-auto px-6 py-16 grid grid-cols-1 md:grid-cols-12 gap-10 items-center">
          <ScrollReveal variant="slide-left" durationMs={900} className="md:col-span-6">
            <div className="relative aspect-[4/3] w-full overflow-hidden border border-[#E5E5E5] bg-[#EAEAE7]">
              <Image
                src="/images/editorial/abir-art-of-wrapping.png"
                alt="ABIR Signature Holiday Gift Wrapping with White Silk Ribbon and Wax Seal"
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover object-center"
              />
            </div>
          </ScrollReveal>

          <ScrollReveal variant="slide-right" delayMs={120} durationMs={900} className="md:col-span-6 space-y-4">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-[#666666]">
              <Sparkles className="w-3.5 h-3.5 text-black" />
              <span>The Art of Giving</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-light uppercase tracking-[0.1em] text-black">
              Signature Holiday Presentation
            </h2>
            <p className="text-sm text-[#4A4A4A] leading-relaxed">
              Every ABIR fragrance creation arrives wrapped in crisp ivory tissue, a branded wax-sealed white silk ribbon, a matching gift envelope, and two 2 ml fragrance vials.
            </p>
            <div className="pt-2 flex flex-wrap gap-4">
              <Link
                href="/gift-finder"
                className="px-7 py-3.5 bg-black text-white text-[11px] uppercase tracking-[0.2em] font-medium hover:bg-[#222222] transition"
              >
                Find the Perfect Gift
              </Link>
              <Link
                href={`/product/${abirNo1.id}`}
                className="px-7 py-3.5 border border-black text-[11px] uppercase tracking-[0.2em] font-medium hover:bg-black hover:text-white transition"
              >
                Customize Gift Message
              </Link>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* Bottom 4-Column "THE HOLIDAY SELECTION" Category Strip */}
      <section className="max-w-5xl mx-auto px-6 py-24 space-y-12 text-center">
        <ScrollReveal variant="fade-up">
          <h2 className="text-2xl sm:text-3xl font-light uppercase tracking-[0.14em] text-black">
            THE HOLIDAY SELECTION
          </h2>
        </ScrollReveal>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
          {HOLIDAY_CATEGORIES.map((cat, idx) => (
            <ScrollReveal key={cat.label} variant="fade-up" delayMs={idx * 105}>
              <button
                onClick={() => selectCategoryAndScroll(cat.label)}
                className="group w-full text-left space-y-3"
              >
                <div className="aspect-square w-full overflow-hidden border border-[#ECECEC]">
                  <EditorialSnowScene
                    imageSrc={cat.imageSrc}
                    tint={cat.tint}
                    silhouette={cat.silhouette}
                    name={cat.label}
                    liquidColor={cat.tint === "midnight" ? "#121826" : "#E4C15A"}
                    accentColor="#B88A38"
                  />
                </div>
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-black group-hover:underline">
                    {cat.label}
                  </div>
                  <div className="text-[10px] text-[#767676] mt-0.5">
                    {cat.caption}
                  </div>
                </div>
              </button>
            </ScrollReveal>
          ))}
        </div>
      </section>

      <AbirFooter />
      <AbirOverlays />
    </div>
  );
}
