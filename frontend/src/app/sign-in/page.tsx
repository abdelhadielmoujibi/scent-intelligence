"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, ArrowRight, Sparkles } from "lucide-react";
import { AbirHeader } from "@/components/AbirHeader";
import { AbirFooter } from "@/components/AbirFooter";
import { AbirOverlays } from "@/components/AbirOverlays";
import { useAuth } from "@/context/AuthContext";

export default function SignInPage() {
  const router = useRouter();
  const { user, signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const result = await signIn(email, password);
    setSubmitting(false);

    if (result.ok) {
      router.push("/account");
    } else {
      setError(result.error ?? "Invalid email or password.");
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#1D1D1D]">
      <AbirHeader activeSubNav="account" />

      {/* Breadcrumb */}
      <div className="max-w-[1440px] mx-auto px-6 sm:px-12 py-4 text-[11px] uppercase tracking-[0.14em] text-[#767676] flex items-center gap-2">
        <Link href="/" className="hover:text-black">The Holiday Selection</Link>
        <span>/</span>
        <span className="text-black font-medium">Sign In</span>
      </div>

      <main className="max-w-5xl mx-auto px-6 pb-24 pt-6 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
        {/* Left Editorial Column */}
        <div className="lg:col-span-5 bg-[#FAFAFA] border border-[#EAEAEA] flex flex-col justify-between overflow-hidden">
          <div className="relative aspect-[4/4.3] w-full bg-[#DCE8F2]">
            <Image
              src="/images/featured/abir-no1-snow.png"
              alt="ABIR N°1 House Account"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 40vw"
              className="object-cover object-center"
            />
          </div>
          <div className="p-6 sm:p-7 space-y-3 border-t border-[#EAEAEA]">
            <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-[#666666]">
              <Sparkles className="w-3.5 h-3.5 text-black" />
              <span>House of ABIR</span>
            </div>
            <h2 className="text-base uppercase tracking-[0.12em] font-medium text-black">
              Member Privileges
            </h2>
            <ul className="space-y-1.5 text-xs text-[#555555]">
              <li>• Sync your saved fragrance wishlist and bespoke gift notes</li>
              <li>• Track orders and personalized bottle engraving requests</li>
              <li>• Complimentary samples &amp; priority holiday wrapping</li>
            </ul>
          </div>
        </div>

        {/* Right Sign In Form */}
        <div className="lg:col-span-7 flex flex-col justify-center">
          <div className="border border-[#E5E5E5] p-7 sm:p-12 space-y-8 bg-white">
            <div className="space-y-2">
              <div className="text-[11px] uppercase tracking-[0.22em] text-[#767676]">
                Maison ABIR · Account Access
              </div>
              <h1 className="text-3xl font-light uppercase tracking-[0.12em] text-black">
                SIGN IN
              </h1>
              <p className="text-xs text-[#666666]">
                Access your ABIR account using your registered email address and password.
              </p>
            </div>

            {user ? (
              <div className="border border-[#E5E5E5] bg-[#FAFAFA] p-6 space-y-4">
                <p className="text-xs uppercase tracking-[0.14em]">
                  Currently signed in as <strong>{user.first_name || user.username}</strong> ({user.email}).
                </p>
                <Link
                  href="/account"
                  className="inline-flex items-center gap-2 px-6 py-3 bg-black text-white text-xs uppercase tracking-[0.2em] hover:bg-[#222222] transition"
                >
                  <span>Go to My Account</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                {error && (
                  <div
                    role="alert"
                    className="border border-black bg-[#FAFAFA] px-4 py-3 text-xs text-black leading-relaxed"
                  >
                    {error}
                  </div>
                )}

                <label className="block space-y-2">
                  <span className="text-[11px] uppercase tracking-[0.16em] font-semibold block">
                    Email Address *
                  </span>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="CUSTOMER@EXAMPLE.COM"
                    className="w-full px-4 py-3.5 border border-[#D4D4D4] focus:border-black outline-none text-xs tracking-wider placeholder:text-[#A1A1AA]"
                  />
                </label>

                <label className="block space-y-2">
                  <span className="text-[11px] uppercase tracking-[0.16em] font-semibold block">
                    Password *
                  </span>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="ENTER YOUR PASSWORD"
                      className="w-full px-4 py-3.5 pr-12 border border-[#D4D4D4] focus:border-black outline-none text-xs tracking-wider placeholder:text-[#A1A1AA]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#666666] hover:text-black"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-4 bg-black text-white text-xs uppercase tracking-[0.22em] font-semibold hover:bg-[#222222] transition disabled:opacity-50"
                >
                  {submitting ? "Signing In..." : "Sign In"}
                </button>
              </form>
            )}

            <div className="pt-6 border-t border-[#EAEAEA] space-y-4">
              <div className="text-xs uppercase tracking-[0.14em] text-[#555555]">
                New to the House of ABIR?
              </div>
              <Link
                href="/sign-up"
                className="w-full py-3.5 border border-black text-black text-xs uppercase tracking-[0.2em] font-medium hover:bg-black hover:text-white transition flex items-center justify-center gap-2"
              >
                <span>Create an Account</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </main>

      <AbirFooter breadcrumbLabel="Account - Sign In" />
      <AbirOverlays />
    </div>
  );
}
