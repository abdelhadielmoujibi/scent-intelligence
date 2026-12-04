"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

const DISMISS_KEY = "abir_sign_in_prompt_dismissed_v1";

export function SignInPrompt() {
  const { user, isReady } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);

  const dismiss = useCallback(() => {
    try {
      sessionStorage.setItem(DISMISS_KEY, "true");
    } catch {
      // The prompt should still close if browser storage is unavailable.
    }
    setIsOpen(false);
  }, []);

  useEffect(() => {
    if (!isReady || user) {
      setIsOpen(false);
      return;
    }

    try {
      setIsOpen(sessionStorage.getItem(DISMISS_KEY) !== "true");
    } catch {
      setIsOpen(true);
    }
  }, [isReady, user]);

  useEffect(() => {
    if (!isOpen) return;

    closeButtonRef.current?.focus();
  }, [isOpen]);

  if (!isReady || user || !isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 px-4 py-8 backdrop-blur-[2px]">
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sign-in-prompt-title"
        aria-describedby="sign-in-prompt-description"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            dismiss();
            return;
          }

          if (event.key !== "Tab") return;
          const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
            'button:not([disabled]), a[href]'
          );
          if (!focusable?.length) return;

          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }}
        className="relative w-full max-w-md border border-[#E5E5E5] bg-white p-7 pt-10 shadow-2xl sm:p-10"
      >
        <button
          ref={closeButtonRef}
          type="button"
          onClick={dismiss}
          aria-label="Close sign-in recommendation"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center text-[#555555] transition hover:bg-[#F5F5F5] hover:text-black"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="space-y-5 text-center">
          <div className="text-[10px] uppercase tracking-[0.24em] text-[#767676]">
            House of ABIR · Your Account
          </div>
          <h2
            id="sign-in-prompt-title"
            className="text-2xl font-light uppercase tracking-[0.12em] text-black sm:text-3xl"
          >
            Make it personal
          </h2>
          <p
            id="sign-in-prompt-description"
            className="text-sm leading-relaxed text-[#555555]"
          >
            For the best experience, sign in to keep your wishlist, gifts, and orders together.
          </p>

          <div className="space-y-3 pt-1">
            <Link
              href="/sign-in"
              onClick={dismiss}
              className="inline-flex w-full items-center justify-center gap-2 bg-black px-6 py-3.5 text-[11px] font-medium uppercase tracking-[0.2em] text-white transition hover:bg-[#222222]"
            >
              <span>Sign in</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/sign-up"
              onClick={dismiss}
              className="inline-flex px-4 py-2 text-[10px] uppercase tracking-[0.16em] text-[#555555] underline underline-offset-4 transition hover:text-black"
            >
              Create an account
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
