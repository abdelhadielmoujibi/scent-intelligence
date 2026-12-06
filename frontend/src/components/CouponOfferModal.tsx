"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Gift, X } from "lucide-react";
import { useOffer } from "@/context/OfferContext";
import { useCart } from "@/context/CartContext";

function formatExpiry(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString(undefined, { weekday: "long", hour: "2-digit", minute: "2-digit" });
}

export function CouponOfferModal() {
  const { offer, modalOpen, closeModal } = useOffer();
  const { openBag, totalCount } = useCart();
  const [copied, setCopied] = useState(false);
  const primaryRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!modalOpen) return;
    primaryRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeModal();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeModal, modalOpen]);

  if (!modalOpen || !offer) return null;

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(offer.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard can be blocked; the code stays visible to copy by hand.
    }
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/45 px-4"
      onClick={closeModal}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="coupon-offer-title"
        aria-describedby="coupon-offer-description"
        onClick={(event) => event.stopPropagation()}
        className="relative w-full max-w-md border border-[#D4D4D4] bg-white p-8 text-center shadow-2xl"
      >
        <button
          type="button"
          onClick={closeModal}
          aria-label="Close offer"
          className="absolute right-4 top-4 p-1 text-[#767676] hover:text-black"
        >
          <X className="h-4 w-4" />
        </button>

        <Gift className="mx-auto h-6 w-6 stroke-[1.5]" aria-hidden="true" />
        <p className="mt-4 text-[10px] uppercase tracking-[0.24em] text-[#767676]">A gift from the House of ABIR</p>
        <h2 id="coupon-offer-title" className="mt-2 text-3xl font-light uppercase tracking-[0.12em] text-black">
          {offer.percent_off}% off your order
        </h2>
        <p id="coupon-offer-description" className="mt-3 text-xs leading-relaxed text-[#555555]">
          Use this code at checkout. It is single-use and valid until {formatExpiry(offer.expires_at)}.
        </p>

        <div className="mt-6 flex items-stretch border border-black">
          <span className="flex-1 py-3 font-mono text-lg tracking-[0.2em] text-black">{offer.code}</span>
          <button
            type="button"
            onClick={copyCode}
            className="flex items-center gap-1.5 border-l border-black px-4 text-[10px] uppercase tracking-[0.16em] hover:bg-black hover:text-white transition"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>
        </div>
        <p className="mt-2 text-[10px] text-[#767676]">The code is saved and applied for you at checkout.</p>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <button
            ref={primaryRef}
            type="button"
            onClick={() => {
              closeModal();
              if (totalCount > 0) openBag();
            }}
            className="flex-1 bg-black py-3.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-white hover:bg-[#222222] transition"
          >
            {totalCount > 0 ? "View my bag" : "Continue shopping"}
          </button>
          <button
            type="button"
            onClick={closeModal}
            className="flex-1 border border-[#D4D4D4] py-3.5 text-[11px] uppercase tracking-[0.2em] text-[#555555] hover:border-black hover:text-black transition"
          >
            Maybe later
          </button>
        </div>
      </section>
    </div>
  );
}
