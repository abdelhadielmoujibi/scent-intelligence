"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Star, Plus, Check, ChevronDown } from "lucide-react";
import { AbirProduct } from "@/data/abirCatalog";
import { AbirHeader } from "@/components/AbirHeader";
import { AbirFooter } from "@/components/AbirFooter";
import { AbirOverlays } from "@/components/AbirOverlays";
import { EditorialSnowScene, StudioFlaconSvg } from "@/components/AbirVisuals";
import { ScrollReveal } from "@/components/ScrollMotion";
import { useCart } from "@/context/CartContext";

interface ProductDetailClientProps {
  product: AbirProduct;
  related: AbirProduct[];
}

export function ProductDetailClient({ product, related }: ProductDetailClientProps) {
  const { addItem, wishlistIds, toggleWishlist } = useCart();
  const [selectedSize, setSelectedSize] = useState(product.sizes[product.sizes.length - 1]);
  const [viewMode, setViewMode] = useState<"studio" | "winter" | "box">(
    product.studioImage ? "studio" : product.editorialImage ? "winter" : "studio"
  );
  const [engraving, setEngraving] = useState("");
  const [giftNote, setGiftNote] = useState("");
  const [openAccordion, setOpenAccordion] = useState<"notes" | "craft" | "services">("notes");
  const [addedBanner, setAddedBanner] = useState(false);

  const isWished = wishlistIds.includes(product.id);

  const handleAdd = () => {
    const customParts = [
      engraving ? `Engraving: ${engraving}` : "",
      giftNote ? `Card: "${giftNote}"` : "",
    ].filter(Boolean);

    addItem({
      key: `${product.id}-${selectedSize.label}-${customParts.join("-")}`,
      id: product.id,
      backendProductId: product.backendId,
      name: product.name,
      subtitle: `${selectedSize.label} · ${product.subtitle}`,
      price: selectedSize.price,
      customNote: customParts.length ? customParts.join(" · ") : undefined,
    });
    setAddedBanner(true);
    setTimeout(() => setAddedBanner(false), 2000);
  };

  return (
    <div className="min-h-screen bg-white text-[#1D1D1D]">
      <AbirHeader activeSubNav="selection" />

      {/* Breadcrumb */}
      <div className="max-w-[1440px] mx-auto px-6 sm:px-12 py-4 text-[11px] uppercase tracking-[0.14em] text-[#767676] flex items-center gap-2">
        <Link href="/" className="hover:text-black">The Holiday Selection</Link>
        <span>/</span>
        <span>{product.category}</span>
        <span>/</span>
        <span className="text-black font-medium">{product.name}</span>
      </div>

      {/* Main Split PDP */}
      <main className="max-w-[1440px] mx-auto px-6 sm:px-12 pb-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16">
        {/* Left Sticky Visual Stage */}
        <div className="lg:col-span-7 lg:sticky lg:top-24 self-start space-y-3">
          <div className="aspect-[4/4.6] max-h-[680px] w-full bg-[#EFEFEF] border border-[#EEEEEE] flex items-center justify-center relative overflow-hidden">
            {viewMode === "winter" ? (
              <EditorialSnowScene
                imageSrc={product.editorialImage ?? product.featureCardImage}
                tint={product.winterSceneTint ?? "sky"}
                silhouette={product.silhouette}
                name={product.name}
                liquidColor={product.liquidColor}
                accentColor={product.accentColor}
              />
            ) : viewMode === "box" ? (
              <Image
                src="/images/editorial/abir-art-of-wrapping.png"
                alt="ABIR Signature Holiday Gift Wrapping"
                fill
                sizes="(max-width: 1024px) 100vw, 55vw"
                className="object-cover object-center"
              />
            ) : product.studioImage ? (
              <Image
                src={product.studioImage}
                alt={product.name}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 55vw"
                className="object-contain object-center"
              />
            ) : (
              <StudioFlaconSvg
                silhouette={product.silhouette}
                name={product.name}
                liquidColor={product.liquidColor}
                accentColor={product.accentColor}
                className="w-64 h-76"
              />
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 text-[11px] uppercase tracking-[0.14em]">
            {[
              { id: "studio", label: "Studio Flacon" },
              { id: "winter", label: "Holiday Campaign" },
              { id: "box", label: "Art of Wrapping" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setViewMode(tab.id as "studio" | "winter" | "box")}
                className={`py-3 border transition ${
                  viewMode === tab.id
                    ? "border-black bg-black text-white font-medium"
                    : "border-[#E5E5E5] bg-[#FAFAFA] text-[#555555] hover:border-black"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Right Product Details & Purchasing */}
        <div className="lg:col-span-5 space-y-7 pt-2">
          <div className="space-y-2 border-b border-[#EAEAEA] pb-6">
            {product.badge && (
              <div className="text-[10px] uppercase tracking-[0.2em] text-[#666666]">
                {product.badge}
              </div>
            )}
            <h1 className="text-2xl sm:text-3xl font-normal uppercase tracking-[0.08em] text-black">
              {product.name}
            </h1>
            <p className="text-xs uppercase tracking-[0.14em] text-[#666666]">
              {product.subtitle}
            </p>
            <div className="flex items-baseline gap-3 pt-2">
              <div className="text-xl font-medium tabular-nums">
                ${selectedSize.price}
              </div>
              {product.original_price != null && product.original_price > selectedSize.price && (
                <div className="text-sm text-[#8A8A8A] line-through tabular-nums">
                  ${product.original_price}
                </div>
              )}
              <span className="ml-auto text-[10px] uppercase tracking-[0.16em] text-[#555555]">
                {product.stock > 0 ? `${product.stock} in stock` : "Out of stock"}
              </span>
            </div>

            <div className="flex flex-wrap gap-2 pt-3 text-[10px] uppercase tracking-[0.16em] text-[#555555]">
              <span className="px-2.5 py-1 bg-[#FAFAFA] border border-[#E5E5E5]">
                {product.brand}
              </span>
              <span className="px-2.5 py-1 bg-[#FAFAFA] border border-[#E5E5E5]">
                {product.gender}
              </span>
              <span className="px-2.5 py-1 bg-[#FAFAFA] border border-[#E5E5E5]">
                {product.concentration}
              </span>
              <span className="px-2.5 py-1 bg-[#FAFAFA] border border-[#E5E5E5]">
                {product.fragrance_family}
              </span>
              <span className="px-2.5 py-1 bg-[#FAFAFA] border border-[#E5E5E5]">
                {product.volume_ml} ML
              </span>
            </div>
          </div>

          <p className="text-sm text-[#4A4A4A] leading-relaxed">
            {product.description}
          </p>

          {/* Size Selector */}
          <div className="space-y-2.5">
            <div className="text-[11px] uppercase tracking-[0.16em] font-semibold">
              Select Size
            </div>
            <div className="flex flex-wrap gap-2">
              {product.sizes.map((sz) => (
                <button
                  key={sz.label}
                  onClick={() => setSelectedSize(sz)}
                  className={`px-4 py-2.5 text-xs uppercase tracking-[0.12em] border transition ${
                    selectedSize.label === sz.label
                      ? "border-black bg-black text-white font-medium"
                      : "border-[#D4D4D4] hover:border-black"
                  }`}
                >
                  {sz.label} · ${sz.price}
                </button>
              ))}
            </div>
          </div>

          {/* Optional Engraving & Gift Note */}
          <div className="border border-[#E5E5E5] bg-[#FAFAFA] p-5 space-y-3">
            <div className="text-[11px] uppercase tracking-[0.16em] font-semibold">
              Complimentary Holiday Personalization
            </div>
            <input
              type="text"
              maxLength={12}
              value={engraving}
              onChange={(e) => setEngraving(e.target.value)}
              placeholder="OPTIONAL BOTTLE ENGRAVING (UP TO 12 CHARS)"
              className="w-full px-3.5 py-2.5 bg-white border border-[#D4D4D4] text-xs uppercase tracking-wider outline-none focus:border-black"
            />
            <input
              type="text"
              maxLength={80}
              value={giftNote}
              onChange={(e) => setGiftNote(e.target.value)}
              placeholder="OPTIONAL HANDWRITTEN GIFT MESSAGE"
              className="w-full px-3.5 py-2.5 bg-white border border-[#D4D4D4] text-xs outline-none focus:border-black"
            />
          </div>

          {/* Actions */}
          <div className="flex gap-3">
            <button
              onClick={handleAdd}
              disabled={product.stock <= 0}
              className="flex-1 py-4 bg-black text-white text-xs uppercase tracking-[0.22em] font-semibold hover:bg-[#222222] transition flex items-center justify-center gap-2"
            >
              {addedBanner ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Added to Bag</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>{product.stock > 0 ? `Add to Bag — $${selectedSize.price}` : "Out of Stock"}</span>
                </>
              )}
            </button>
            <button
              onClick={() => toggleWishlist(product.id)}
              aria-label="Save to wishlist"
              className="w-14 border border-black flex items-center justify-center hover:bg-[#FAFAFA] transition"
            >
              <Star className={`w-4 h-4 ${isWished ? "fill-black" : ""}`} />
            </button>
          </div>

          {/* Minimal Accordions */}
          <div className="border-t border-[#E5E5E5] divide-y divide-[#E5E5E5]">
            <div>
              <button
                onClick={() => setOpenAccordion("notes")}
                className="w-full py-4 flex items-center justify-between text-xs uppercase tracking-[0.16em] font-semibold"
              >
                <span>Olfactory Composition</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${
                    openAccordion === "notes" ? "rotate-180" : ""
                  }`}
                />
              </button>
              {openAccordion === "notes" && (
                <div className="pb-4 space-y-2 text-xs text-[#4A4A4A]">
                  <div><strong>Top Notes:</strong> {product.notes.top.join(", ")}</div>
                  <div><strong>Heart Notes:</strong> {product.notes.heart.join(", ")}</div>
                  <div><strong>Base Notes:</strong> {product.notes.base.join(", ")}</div>
                </div>
              )}
            </div>

            <div>
              <button
                onClick={() => setOpenAccordion("craft")}
                className="w-full py-4 flex items-center justify-between text-xs uppercase tracking-[0.16em] font-semibold"
              >
                <span>Inspiration &amp; Craft</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${
                    openAccordion === "craft" ? "rotate-180" : ""
                  }`}
                />
              </button>
              {openAccordion === "craft" && (
                <p className="pb-4 text-xs text-[#4A4A4A] leading-relaxed">
                  {product.inspiration} Blended and aged in small numbered batches for the House of ABIR.
                </p>
              )}
            </div>

            <div>
              <button
                onClick={() => setOpenAccordion("services")}
                className="w-full py-4 flex items-center justify-between text-xs uppercase tracking-[0.16em] font-semibold"
              >
                <span>The Art of Wrapping &amp; Delivery</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${
                    openAccordion === "services" ? "rotate-180" : ""
                  }`}
                />
              </button>
              {openAccordion === "services" && (
                <p className="pb-4 text-xs text-[#4A4A4A] leading-relaxed">
                  Complimentary express delivery, white silk ribbon signature gift box, and two 2 ml ABIR discovery vials included with every purchase.
                </p>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Related Creations */}
      <section className="max-w-[1440px] mx-auto px-6 sm:px-12 pb-20 space-y-8 border-t border-[#EAEAEA] pt-14">
        <ScrollReveal variant="fade-up">
          <h2 className="text-center text-xl uppercase tracking-[0.16em] font-light">
            More From The Holiday Selection
          </h2>
        </ScrollReveal>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {related.map((rel, idx) => (
            <ScrollReveal key={rel.id} variant="fade-up" delayMs={idx * 90} className="h-full">
              <Link
                href={`/product/${rel.id}`}
                className="group h-full bg-[#F6F6F6] border border-[#F0F0F0] flex flex-col justify-between hover:border-black transition overflow-hidden"
              >
                {rel.studioImage || rel.editorialImage ? (
                  <div className="relative aspect-[4/4.2] w-full overflow-hidden bg-[#EFEFEF]">
                    <Image
                      src={rel.studioImage ?? rel.editorialImage ?? ""}
                      alt={rel.name}
                      fill
                      sizes="(max-width: 768px) 50vw, 25vw"
                      className="object-cover object-center group-hover:scale-105 transition-transform"
                    />
                  </div>
                ) : (
                  <div className="py-6 flex justify-center">
                    <StudioFlaconSvg
                      silhouette={rel.silhouette}
                      name={rel.name}
                      liquidColor={rel.liquidColor}
                      accentColor={rel.accentColor}
                      className="w-36 h-44 group-hover:scale-105 transition-transform"
                    />
                  </div>
                )}
                <div className="p-5 bg-white">
                  <div className="text-xs font-semibold uppercase tracking-wider">
                    {rel.name}
                  </div>
                  <div className="text-[11px] text-[#666666] mt-0.5">${rel.price}</div>
                </div>
              </Link>
            </ScrollReveal>
          ))}
        </div>
      </section>

      <AbirFooter breadcrumbLabel={product.name} />
      <AbirOverlays />
    </div>
  );
}
