"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Plus, Star, Check, Sparkles } from "lucide-react";
import {
  ABIR_PRODUCTS,
  AbirCategory,
  AbirProduct,
  HOLIDAY_CATEGORIES,
  ProductGender,
} from "@/data/abirCatalog";
import { AbirHeader } from "@/components/AbirHeader";
import { AbirFooter } from "@/components/AbirFooter";
import { AbirOverlays } from "@/components/AbirOverlays";
import { SignInPrompt } from "@/components/SignInPrompt";
import { EditorialSnowScene, StudioFlaconSvg, WinterHeroCanvas } from "@/components/AbirVisuals";
import { ParallaxFrame, ScrollReveal } from "@/components/ScrollMotion";
import { useCart } from "@/context/CartContext";
import { useTracking } from "@/context/TrackingContext";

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
      backendProductId: product.backendId,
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
              backendProductId: product.backendId,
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

interface BackendCatalogItem {
  id: number;
  brand?: string;
  name: string;
  slug: string;
  description?: string;
  price: string | number;
  original_price?: string | number | null;
  volume_ml?: number;
  gender?: ProductGender;
  fragrance_family?: string;
  concentration?: string;
  stock?: number;
}

export default function AbirHolidaySelectionPage() {
  const { trackEvent } = useTracking();
  const [activeCategory, setActiveCategory] = useState<AbirCategory | "ALL">("FRAGRANCE");
  const [activeGender, setActiveGender] = useState<ProductGender | "ALL">("ALL");
  const [catalogProducts, setCatalogProducts] = useState<AbirProduct[]>(ABIR_PRODUCTS);

  useEffect(() => {
    let active = true;
    fetch("/api/catalog/products")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const rows: BackendCatalogItem[] = Array.isArray(data)
          ? data
          : Array.isArray(data?.results)
            ? data.results
            : [];
        if (rows.length === 0) return;

        setCatalogProducts((prev) =>
          prev.map((local) => {
            const match = rows.find(
              (r) =>
                r.slug?.toLowerCase() === local.id.toLowerCase() ||
                r.name?.toUpperCase() === local.name.toUpperCase()
            );
            if (!match) return local;
            const livePrice = Number(match.price);
            return {
              ...local,
              backendId: match.id,
              brand: match.brand || local.brand,
              price: Number.isFinite(livePrice) ? livePrice : local.price,
              original_price:
                match.original_price != null ? Number(match.original_price) : local.original_price,
              volume_ml: match.volume_ml ?? local.volume_ml,
              gender: match.gender ?? local.gender,
              fragrance_family: match.fragrance_family || local.fragrance_family,
              concentration: match.concentration || local.concentration,
              stock: match.stock ?? local.stock,
              description: match.description || local.description,
            };
          })
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const stMoritz = catalogProducts[0] ?? ABIR_PRODUCTS[0];
  const noirCoffret = catalogProducts[6] ?? ABIR_PRODUCTS[6];
  const block1Small = catalogProducts.slice(1, 5);
  const block2Row = catalogProducts.slice(8, 12);
  const abirNo1 = catalogProducts[5] ?? ABIR_PRODUCTS[5];
  const block3Small = [
    catalogProducts[12] ?? ABIR_PRODUCTS[12],
    catalogProducts[13] ?? ABIR_PRODUCTS[13],
    catalogProducts[14] ?? ABIR_PRODUCTS[14],
    catalogProducts[15] ?? ABIR_PRODUCTS[15],
  ];
  const noirExclusif = catalogProducts[7] ?? ABIR_PRODUCTS[7];

  const handleCategoryChange = (cat: AbirCategory | "ALL") => {
    setActiveCategory(cat);
    trackEvent({
      event_type: "CATEGORY_VIEW",
      page_type: "CATEGORY",
      page_path: "/category",
    });
  };

  const handleGenderChange = (gender: ProductGender | "ALL") => {
    setActiveGender(gender);
    trackEvent({
      event_type: "CATEGORY_VIEW",
      page_type: "CATEGORY",
      page_path: "/category",
    });
  };

  const filteredProducts = catalogProducts.filter((p) => {
    const matchesCat = activeCategory === "ALL" || p.category === activeCategory;
    const matchesGender = activeGender === "ALL" || p.gender === activeGender;
    return matchesCat && matchesGender;
  });

  const selectCategoryAndScroll = (cat: AbirCategory) => {
    handleCategoryChange(cat);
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
                  onClick={() => handleCategoryChange(cat)}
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
              onClick={() => handleCategoryChange("ALL")}
              className={`pb-1 transition border-b ${
                activeCategory === "ALL"
                  ? "font-semibold text-black border-black"
                  : "text-[#666666] border-transparent hover:text-black"
              }`}
            >
              VIEW ALL ({catalogProducts.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-4 text-[10px] uppercase tracking-[0.18em]">
            {(["ALL", "WOMEN", "MEN", "UNISEX"] as const).map((g) => {
              const isActive = activeGender === g;
              return (
                <button
                  key={g}
                  onClick={() => handleGenderChange(g)}
                  className={`px-3 py-1 border transition ${
                    isActive
                      ? "border-black bg-black text-white font-medium"
                      : "border-[#E5E5E5] text-[#666666] hover:border-black hover:text-black"
                  }`}
                >
                  {g === "ALL" ? "ALL GENDERS" : g}
                </button>
              );
            })}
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
        {activeGender === "ALL" && (activeCategory === "FRAGRANCE" || activeCategory === "ALL") ? (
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
              {catalogProducts.slice(0, 4).map((product, idx) => (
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
      <SignInPrompt />
    </div>
  );
}
