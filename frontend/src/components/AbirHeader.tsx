"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Search, User, Star, ShoppingBag, ChevronDown } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { ScrollProgressLine } from "@/components/ScrollMotion";

interface AbirHeaderProps {
  activeSubNav?: "season" | "selection" | "wrapping" | "finder" | "account";
  overlayOnHero?: boolean;
}

export function AbirHeader({
  activeSubNav = "selection",
  overlayOnHero = false,
}: AbirHeaderProps) {
  const { totalCount, wishlistIds, openBag, openWishlist, openSearch } = useCart();
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const subNavItems = [
    { id: "season", label: "AN ENCHANTED WINTER SEASON", href: "/#seasonal-story" },
    { id: "selection", label: "THE GIFT SELECTION", href: "/" },
    { id: "wrapping", label: "THE ART OF WRAPPING", href: "/#art-of-wrapping" },
    { id: "finder", label: "FIND THE PERFECT GIFT", href: "/gift-finder" },
  ] as const;

  const currentLabel =
    activeSubNav === "account"
      ? "MY ACCOUNT"
      : subNavItems.find((i) => i.id === activeSubNav)?.label ?? "THE GIFT SELECTION";

  return (
    <>
      <ScrollProgressLine />
      {/* Main Brand Header */}
      <header
        className={`w-full z-30 ${
          overlayOnHero
            ? "absolute top-0 inset-x-0 bg-transparent"
            : "relative bg-white border-b border-[#EFEFEF]"
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-5 sm:px-10 h-16 sm:h-20 grid grid-cols-3 items-center">
          <div className="text-[11px] uppercase tracking-[0.22em] text-[#4A4A4A] hidden sm:block">
            <Link href="/" className="hover:text-black transition">
              Haute Parfumerie
            </Link>
          </div>
          <div className="sm:hidden" />

          <Link href="/" className="text-center justify-self-center">
            <span className="text-2xl sm:text-3xl font-semibold tracking-[0.26em] text-black">
              ABIR
            </span>
          </Link>

          <div className="flex items-center justify-end gap-4 sm:gap-5 text-black">
            <button
              onClick={openSearch}
              aria-label="Search ABIR"
              className="p-1 hover:opacity-60 transition"
            >
              <Search className="w-[18px] h-[18px] stroke-[1.5]" />
            </button>
            <Link
              href={user ? "/account" : "/sign-in"}
              aria-label={user ? "My ABIR Account" : "Sign In"}
              className="relative p-1 hover:opacity-60 transition inline-flex items-center gap-1.5"
            >
              <User className="w-[18px] h-[18px] stroke-[1.5]" />
              {user && (
                <>
                  <span className="w-1.5 h-1.5 rounded-full bg-black" />
                  <span className="hidden lg:inline text-[10px] font-semibold uppercase tracking-[0.14em]">
                    {user.first_name || user.username}
                  </span>
                </>
              )}
            </Link>
            <button
              onClick={openWishlist}
              aria-label="Wishlist"
              className="relative p-1 hover:opacity-60 transition"
            >
              <Star className="w-[18px] h-[18px] stroke-[1.5]" />
              {wishlistIds.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-black" />
              )}
            </button>
            <button
              onClick={openBag}
              aria-label="Shopping Bag"
              className="relative p-1 hover:opacity-60 transition flex items-center gap-1"
            >
              <ShoppingBag className="w-[18px] h-[18px] stroke-[1.5]" />
              {totalCount > 0 && (
                <span className="text-[10px] font-semibold tabular-nums">
                  {totalCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Floating Centered White Rectangular Sub-Nav */}
      <div
        className={`sticky top-3 z-20 px-4 pointer-events-none ${
          overlayOnHero ? "-mt-[470px] sm:-mt-[582px] mb-[415px] sm:mb-[527px]" : "py-4 bg-transparent"
        }`}
      >
        <nav
          aria-label="Holiday navigation"
          className="pointer-events-auto max-w-[820px] mx-auto bg-white border border-[#E6E6E6] shadow-[0_4px_24px_rgba(0,0,0,0.06)]"
        >
          {/* Desktop 4-link horizontal strip */}
          <ul className="hidden md:flex items-center justify-between px-6 h-11 text-[11px] tracking-[0.1em] uppercase">
            {subNavItems.map((item) => {
              const isActive = item.id === activeSubNav;
              return (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    className={`transition whitespace-nowrap ${
                      isActive
                        ? "font-semibold text-black"
                        : "text-[#666666] hover:text-black"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>

          {/* Mobile Compact Dropdown */}
          <div className="md:hidden">
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="w-full h-11 px-5 flex items-center justify-between text-[11px] font-semibold tracking-[0.12em] uppercase text-black"
            >
              <span>{currentLabel}</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${
                  mobileMenuOpen ? "rotate-180" : ""
                }`}
              />
            </button>
            {mobileMenuOpen && (
              <ul className="border-t border-[#EAEAEA] divide-y divide-[#F2F2F2] bg-white">
                {subNavItems.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`block px-5 py-3 text-[11px] tracking-[0.12em] uppercase ${
                        item.id === activeSubNav
                          ? "font-semibold text-black bg-[#FAFAFA]"
                          : "text-[#666666]"
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </nav>
      </div>
    </>
  );
}
