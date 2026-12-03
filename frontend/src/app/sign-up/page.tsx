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

export default function SignUpPage() {
  const router = useRouter();
  const { signUp } = useAuth();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (/^\d+$/.test(password)) {
      setError("Password cannot be entirely numeric.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    const result = await signUp({
      email,
      password,
      first_name: firstName,
      last_name: lastName,
      username,
    });
    setSubmitting(false);

    if (result.ok) {
      router.push("/account");
    } else {
      setError(result.error ?? "Unable to create account.");
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#1D1D1D]">
      <AbirHeader activeSubNav="account" />

      {/* Breadcrumb */}
      <div className="max-w-[1440px] mx-auto px-6 sm:px-12 py-4 text-[11px] uppercase tracking-[0.14em] text-[#767676] flex items-center gap-2">
        <Link href="/" className="hover:text-black">The Holiday Selection</Link>
        <span>/</span>
        <span className="text-black font-medium">Create Account</span>
      </div>

      <main className="max-w-5xl mx-auto px-6 pb-24 pt-6 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
        {/* Left Editorial Column */}
        <div className="lg:col-span-5 bg-[#FAFAFA] border border-[#EAEAEA] flex flex-col justify-between overflow-hidden">
          <div className="relative aspect-[4/3.6] w-full bg-[#EAEAE7]">
            <Image
              src="/images/editorial/abir-art-of-wrapping.png"
              alt="ABIR Signature Holiday Gift Wrapping"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 40vw"
              className="object-cover object-center"
            />
          </div>
          <div className="p-6 sm:p-7 space-y-3 border-t border-[#EAEAEA]">
            <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-[#666666]">
              <Sparkles className="w-3.5 h-3.5 text-black" />
              <span>Create Your Profile</span>
            </div>
            <h2 className="text-base uppercase tracking-[0.12em] font-medium text-black">
              The ABIR Experience
            </h2>
            <p className="text-xs text-[#555555] leading-relaxed">
              Register to preserve your bespoke fragrance profile, save limited-edition winter coffrets, and streamline holiday checkout with complimentary ribboned presentation.
            </p>
          </div>
        </div>

        {/* Right Sign Up Form */}
        <div className="lg:col-span-7 flex flex-col justify-center">
          <div className="border border-[#E5E5E5] p-7 sm:p-10 space-y-6 bg-white">
            <div className="space-y-2">
              <div className="text-[11px] uppercase tracking-[0.22em] text-[#767676]">
                Maison ABIR · Registration
              </div>
              <h1 className="text-3xl font-light uppercase tracking-[0.12em] text-black">
                CREATE ACCOUNT
              </h1>
              <p className="text-xs text-[#666666]">
                Enter your email and password to join the House of ABIR. Name and username are optional.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div
                  role="alert"
                  className="border border-black bg-[#FAFAFA] px-4 py-3 text-xs text-black leading-relaxed"
                >
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-[11px] uppercase tracking-[0.16em] font-semibold block">
                    First Name
                  </span>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="OPTIONAL"
                    className="w-full px-4 py-3 border border-[#D4D4D4] focus:border-black outline-none text-xs tracking-wider placeholder:text-[#A1A1AA]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-[11px] uppercase tracking-[0.16em] font-semibold block">
                    Last Name
                  </span>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="OPTIONAL"
                    className="w-full px-4 py-3 border border-[#D4D4D4] focus:border-black outline-none text-xs tracking-wider placeholder:text-[#A1A1AA]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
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
                    className="w-full px-4 py-3 border border-[#D4D4D4] focus:border-black outline-none text-xs tracking-wider placeholder:text-[#A1A1AA]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-[11px] uppercase tracking-[0.16em] font-semibold block">
                    Username
                  </span>
                  <input
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="OPTIONAL (AUTO FROM EMAIL)"
                    className="w-full px-4 py-3 border border-[#D4D4D4] focus:border-black outline-none text-xs tracking-wider placeholder:text-[#A1A1AA]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-[11px] uppercase tracking-[0.16em] font-semibold block">
                    Password *
                  </span>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="MIN. 8 CHARACTERS"
                      className="w-full px-4 py-3 pr-10 border border-[#D4D4D4] focus:border-black outline-none text-xs tracking-wider placeholder:text-[#A1A1AA]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#666666] hover:text-black"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-[11px] uppercase tracking-[0.16em] font-semibold block">
                    Confirm Password *
                  </span>
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="RE-ENTER PASSWORD"
                    className="w-full px-4 py-3 border border-[#D4D4D4] focus:border-black outline-none text-xs tracking-wider placeholder:text-[#A1A1AA]"
                  />
                </label>
              </div>

              <p className="text-[11px] text-[#767676]">
                Use at least 8 characters and avoid common or numeric-only passwords.
              </p>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-4 bg-black text-white text-xs uppercase tracking-[0.22em] font-semibold hover:bg-[#222222] transition disabled:opacity-50"
              >
                {submitting ? "Creating Account..." : "Create Account"}
              </button>
            </form>

            <div className="pt-5 border-t border-[#EAEAEA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs text-[#555555]">
                Already possess an ABIR profile?
              </span>
              <Link
                href="/sign-in"
                className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] font-semibold underline hover:opacity-65 transition"
              >
                <span>Sign In</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </main>

      <AbirFooter breadcrumbLabel="Account - Create Account" />
      <AbirOverlays />
    </div>
  );
}
