import type { Metadata } from "next";
import { Jost, Cormorant_Garamond } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { TrackingProvider } from "@/context/TrackingContext";
import { CartProvider } from "@/context/CartContext";
import { TrackingConsentControl } from "@/components/TrackingConsentControl";
import { OfferProvider } from "@/context/OfferContext";
import { CouponOfferModal } from "@/components/CouponOfferModal";

const jost = Jost({
  variable: "--font-jost",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: "Fragrance Gift Selection | ABIR",
  description:
    "Discover the ABIR Holiday Fragrance Selection — timeless extraits, limited-edition coffrets, and signature art of wrapping.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${jost.variable} ${cormorant.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-white text-[#1D1D1D] font-[family-name:var(--font-jost)] selection:bg-black selection:text-white">
        <AuthProvider>
          <TrackingProvider>
            <OfferProvider>
              <CartProvider>
                {children}
                <TrackingConsentControl />
                <CouponOfferModal />
              </CartProvider>
            </OfferProvider>
          </TrackingProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
