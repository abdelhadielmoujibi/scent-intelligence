"use client";

import React from "react";
import Link from "next/link";
import { LogOut, Star, ShoppingBag, Sparkles, ArrowRight } from "lucide-react";
import { AbirHeader } from "@/components/AbirHeader";
import { AbirFooter } from "@/components/AbirFooter";
import { AbirOverlays } from "@/components/AbirOverlays";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";

export default function AccountPage() {
  const { user, authMode, isReady, signOut } = useAuth();
  const { totalCount, wishlistIds, openBag, openWishlist } = useCart();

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
              Sign in or create an account to view your saved selection, shopping bag, and personalized scent consultation.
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
          <div className="space-y-8">
            {/* Profile Header */}
            <div className="border border-[#E5E5E5] p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 bg-[#FAFAFA]">
              <div className="space-y-1.5">
                <div className="text-[11px] uppercase tracking-[0.22em] text-[#666666]">
                  Maison ABIR · {user.role ?? "CUSTOMER"}
                  {authMode === "preview" && " · Preview Session"}
                </div>
                <h1 className="text-2xl sm:text-3xl font-light uppercase tracking-[0.1em] text-black">
                  Welcome, {user.first_name || user.username} {user.last_name}
                </h1>
                <p className="text-xs text-[#666666]">
                  @{user.username}
                  {user.email ? ` · ${user.email}` : ""}
                </p>
              </div>

              <button
                onClick={signOut}
                className="inline-flex items-center gap-2 px-5 py-3 border border-black text-xs uppercase tracking-[0.18em] hover:bg-black hover:text-white transition self-start sm:self-center"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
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
                href="/gift-finder"
                className="border border-[#E5E5E5] p-6 hover:border-black transition space-y-2 bg-white block"
              >
                <Sparkles className="w-4 h-4 stroke-[1.5]" />
                <div className="text-xs uppercase tracking-[0.16em] font-semibold pt-2 flex items-center justify-between">
                  <span>Gift Finder</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
                <p className="text-xs text-[#666666]">
                  Discover tailored fragrances and seasonal gift sets.
                </p>
              </Link>
            </div>
          </div>
        )}
      </main>

      <AbirFooter breadcrumbLabel="My Account" />
      <AbirOverlays />
    </div>
  );
}
