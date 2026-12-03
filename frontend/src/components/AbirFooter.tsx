"use client";

import React from "react";
import Link from "next/link";
import { useCart } from "@/context/CartContext";
import { ScrollReveal } from "@/components/ScrollMotion";

interface AbirFooterProps {
  breadcrumbLabel?: string;
}

export function AbirFooter({
  breadcrumbLabel = "Holiday 26 - Fragrance Gift Selection",
}: AbirFooterProps) {
  const { highContrast, setHighContrast } = useCart();

  return (
    <footer className="w-full">
      {/* White Breadcrumb Strip */}
      <div className="border-t border-[#EAEAEA] bg-white">
        <div className="max-w-[1440px] mx-auto px-6 sm:px-12 py-4 flex items-center gap-2 text-[11px] text-[#666666]">
          <Link href="/" className="font-bold tracking-[0.18em] text-black uppercase">
            ABIR
          </Link>
          <span>▪</span>
          <span>{breadcrumbLabel}</span>
        </div>
      </div>

      {/* Pure Black Luxury Footer */}
      <div className="bg-black text-white">
        <ScrollReveal variant="fade-up" durationMs={850}>
          <div className="max-w-[1440px] mx-auto px-6 sm:px-12 pt-14 pb-10">
          {/* Centered Wordmark */}
          <div className="text-center pb-14">
            <Link
              href="/"
              className="text-3xl sm:text-4xl font-semibold tracking-[0.34em] text-white"
            >
              ABIR
            </Link>
          </div>

          {/* 4 Columns */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 pb-16 text-xs">
            <div className="space-y-3">
              <div className="font-semibold uppercase tracking-[0.14em] text-white">
                Explore ABIR.com
              </div>
              <ul className="space-y-2 text-[#9B9B9B]">
                <li><Link href="/#fragrance-grid" className="hover:text-white transition">Fragrance</Link></li>
                <li><Link href="/#fragrance-grid" className="hover:text-white transition">Oud &amp; Extraits</Link></li>
                <li><Link href="/#fragrance-grid" className="hover:text-white transition">Home &amp; Candles</Link></li>
                <li><Link href="/#fragrance-grid" className="hover:text-white transition">Holiday Sets</Link></li>
                <li><Link href="/gift-finder" className="hover:text-white transition">Find the Perfect Gift</Link></li>
              </ul>
            </div>

            <div className="space-y-3">
              <div className="font-semibold uppercase tracking-[0.14em] text-white">
                Online Services
              </div>
              <ul className="space-y-2 text-[#9B9B9B]">
                <li><Link href="/account" className="hover:text-white transition">My Account</Link></li>
                <li><Link href="/sign-in" className="hover:text-white transition">Sign In</Link></li>
                <li><Link href="/sign-up" className="hover:text-white transition">Create Account</Link></li>
                <li><Link href="/#art-of-wrapping" className="hover:text-white transition">The Art of Wrapping</Link></li>
                <li><Link href="/#art-of-wrapping" className="hover:text-white transition">Complimentary Shipping</Link></li>
                <li><Link href="/gift-finder" className="hover:text-white transition">E-Gift Consultation</Link></li>
              </ul>
            </div>

            <div className="space-y-3">
              <div className="font-semibold uppercase tracking-[0.14em] text-white">
                Boutique Services
              </div>
              <ul className="space-y-2 text-[#9B9B9B]">
                <li><Link href="/gift-finder" className="hover:text-white transition">Book an Olfactory Session</Link></li>
                <li><Link href="/#seasonal-story" className="hover:text-white transition">Click &amp; Collect</Link></li>
                <li><Link href="/#seasonal-story" className="hover:text-white transition">Bottle Engraving Atelier</Link></li>
              </ul>
            </div>

            <div className="space-y-3">
              <div className="font-semibold uppercase tracking-[0.14em] text-white">
                The House of ABIR
              </div>
              <ul className="space-y-2 text-[#9B9B9B]">
                <li><Link href="/#seasonal-story" className="hover:text-white transition">Heritage &amp; Origins (عبير)</Link></li>
                <li><Link href="/#seasonal-story" className="hover:text-white transition">Grasse &amp; Dhofar Sourcing</Link></li>
                <li><Link href="/#seasonal-story" className="hover:text-white transition">Sustainability Commitment</Link></li>
                <li><Link href="/#seasonal-story" className="hover:text-white transition">Privacy &amp; Legal</Link></li>
              </ul>
            </div>
          </div>

          {/* High Contrast Accessibility Switch */}
          <div className="pb-8 flex items-center gap-4">
            <span className="text-xs text-[#CCCCCC]">Enable high contrast</span>
            <button
              type="button"
              role="switch"
              aria-checked={highContrast}
              onClick={() => setHighContrast(!highContrast)}
              className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                highContrast ? "bg-white justify-end" : "bg-[#4A4A4A] justify-start"
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full transition ${
                  highContrast ? "bg-black" : "bg-white"
                }`}
              />
            </button>
          </div>

          {/* Bottom Hairline Bar */}
          <div className="border-t border-white/15 pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[11px] text-[#9B9B9B]">
            <div className="flex items-center gap-3">
              <span>Change location and language</span>
              <span className="text-white">United States - English (US)</span>
            </div>
            <div className="flex items-center gap-5 uppercase tracking-widest text-[10px]">
              <a href="#top" className="hover:text-white transition">Instagram</a>
              <a href="#top" className="hover:text-white transition">YouTube</a>
              <a href="#top" className="hover:text-white transition">LinkedIn</a>
            </div>
          </div>
          </div>
        </ScrollReveal>
      </div>
    </footer>
  );
}
