import React from "react";
import Image from "next/image";
import { BottleSilhouette } from "@/data/abirCatalog";
import { ParallaxFrame } from "@/components/ScrollMotion";

interface StudioFlaconProps {
  silhouette: BottleSilhouette;
  name: string;
  liquidColor?: string;
  accentColor?: string;
  className?: string;
}

export function StudioFlaconSvg({
  silhouette,
  name,
  liquidColor = "#E4C15A",
  accentColor = "#111111",
  className = "w-44 h-56",
}: StudioFlaconProps) {
  if (silhouette === "round-aura") {
    return (
      <svg viewBox="0 0 220 260" className={className} aria-label={name}>
        <defs>
          <radialGradient id="auraSphere" cx="38%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
            <stop offset="45%" stopColor={liquidColor} stopOpacity="0.72" />
            <stop offset="100%" stopColor={accentColor} stopOpacity="0.45" />
          </radialGradient>
        </defs>
        <ellipse cx="110" cy="236" rx="46" ry="7" fill="rgba(0,0,0,0.12)" />
        <rect x="92" y="24" width="36" height="28" rx="2" fill="#E4E4E7" stroke="#A1A1AA" strokeWidth="1" />
        <rect x="95" y="27" width="12" height="22" fill="#FFFFFF" fillOpacity="0.55" />
        <rect x="98" y="52" width="24" height="11" fill="#D4D4D8" />
        <circle cx="110" cy="144" r="78" fill="url(#auraSphere)" stroke="#D4D4D8" strokeWidth="2.5" />
        <circle cx="110" cy="144" r="69" fill="none" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1.5" />
        <text x="110" y="138" textAnchor="middle" fill="#18181B" fontSize="11" letterSpacing="3.5" fontWeight="600">
          ABIR
        </text>
        <text x="110" y="153" textAnchor="middle" fill="#3F3F46" fontSize="6" letterSpacing="1.8">
          SPLENDIDE
        </text>
      </svg>
    );
  }

  if (silhouette === "noir-monolith") {
    return (
      <svg viewBox="0 0 220 260" className={className} aria-label={name}>
        <defs>
          <linearGradient id="noirBottleGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#263147" />
            <stop offset="45%" stopColor="#090D16" />
            <stop offset="100%" stopColor="#121826" />
          </linearGradient>
        </defs>
        <ellipse cx="110" cy="236" rx="52" ry="8" fill="rgba(0,0,0,0.22)" />
        <rect x="90" y="34" width="40" height="34" rx="2" fill="#0B0B0D" />
        <rect x="94" y="36" width="8" height="30" fill="#FFFFFF" fillOpacity="0.14" />
        <rect x="97" y="68" width="26" height="6" fill="#27272A" />
        <rect x="52" y="74" width="116" height="156" rx="5" fill="url(#noirBottleGrad)" stroke="#1E293B" strokeWidth="1.5" />
        <rect x="58" y="80" width="14" height="144" fill="#FFFFFF" fillOpacity="0.08" />
        <text x="110" y="128" textAnchor="middle" fill="#E5C97B" fontSize="10" letterSpacing="3.5" fontWeight="600">
          NOIR DE
        </text>
        <text x="110" y="147" textAnchor="middle" fill="#FFFFFF" fontSize="16" letterSpacing="4.5" fontWeight="600">
          ABIR
        </text>
        <text x="110" y="196" textAnchor="middle" fill="#94A3B8" fontSize="6.5" letterSpacing="2">
          EXTRAIT DE PARFUM
        </text>
      </svg>
    );
  }

  if (silhouette === "tall-eaux") {
    return (
      <svg viewBox="0 0 220 260" className={className} aria-label={name}>
        <ellipse cx="110" cy="238" rx="46" ry="7" fill="rgba(0,0,0,0.12)" />
        <rect x="90" y="20" width="40" height="36" rx="2" fill="#111111" />
        <rect x="94" y="23" width="8" height="30" fill="#FFFFFF" fillOpacity="0.15" />
        <rect x="64" y="58" width="92" height="174" rx="10" fill={liquidColor} fillOpacity="0.58" stroke="#D4D4D8" strokeWidth="1.5" />
        <rect x="70" y="64" width="12" height="162" fill="#FFFFFF" fillOpacity="0.38" />
        <rect x="74" y="106" width="72" height="72" fill="#FFFFFF" stroke="#E4E4E7" strokeWidth="0.9" />
        <text x="110" y="129" textAnchor="middle" fill="#52525B" fontSize="6" letterSpacing="1.8">
          LES EAUX
        </text>
        <text x="110" y="147" textAnchor="middle" fill="#111111" fontSize="14" letterSpacing="4" fontWeight="600">
          ABIR
        </text>
        <text x="110" y="164" textAnchor="middle" fill="#52525B" fontSize="6" letterSpacing="2">
          PARIS
        </text>
      </svg>
    );
  }

  if (silhouette === "crush-box") {
    return (
      <svg viewBox="0 0 240 260" className={className} aria-label={name}>
        <ellipse cx="122" cy="236" rx="88" ry="8" fill="rgba(0,0,0,0.12)" />
        <rect x="22" y="54" width="94" height="176" fill="#FFFFFF" stroke="#E4E4E7" strokeWidth="1.2" />
        <path d="M22 54 L70 90 L22 128 Z" fill="#C9A45C" fillOpacity="0.35" />
        <path d="M116 146 L72 192 L116 230 Z" fill="#C9A45C" fillOpacity="0.45" />
        <rect x="44" y="96" width="50" height="44" fill="#111111" />
        <text x="69" y="116" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" letterSpacing="2.5" fontWeight="600">
          ABIR
        </text>
        <text x="69" y="129" textAnchor="middle" fill="#C9A45C" fontSize="5.5" letterSpacing="1.2">
          HOLIDAY
        </text>
        <rect x="160" y="64" width="32" height="26" rx="2" fill="#FFFFFF" stroke="#D4D4D8" strokeWidth="1.2" />
        <rect x="136" y="96" width="80" height="134" rx="5" fill={liquidColor} fillOpacity="0.72" stroke="#D4D4D8" strokeWidth="1.5" />
        <rect x="148" y="122" width="56" height="58" fill="#FFFFFF" stroke="#E4E4E7" strokeWidth="0.8" />
        <text x="176" y="148" textAnchor="middle" fill="#111111" fontSize="11" letterSpacing="3" fontWeight="600">
          ABIR
        </text>
        <text x="176" y="164" textAnchor="middle" fill="#52525B" fontSize="5.5" letterSpacing="1">
          EXTRAIT
        </text>
      </svg>
    );
  }

  if (silhouette === "gift-coffret") {
    return (
      <svg viewBox="0 0 240 260" className={className} aria-label={name}>
        <ellipse cx="120" cy="236" rx="88" ry="8" fill="rgba(0,0,0,0.16)" />
        <rect x="30" y="54" width="180" height="176" rx="3" fill="#FAF8F3" stroke="#111111" strokeWidth="1.6" />
        <rect x="38" y="62" width="164" height="160" fill="#FFFFFF" stroke="#C9A45C" strokeWidth="1" />
        <line x1="120" y1="62" x2="120" y2="222" stroke="#E4E4E7" strokeWidth="1" />
        <rect x="66" y="92" width="24" height="16" fill="#111111" />
        <rect x="52" y="110" width="52" height="92" rx="3" fill={liquidColor} fillOpacity="0.75" stroke="#111111" strokeWidth="1" />
        <rect x="60" y="132" width="36" height="36" fill="#FFFFFF" />
        <text x="78" y="152" textAnchor="middle" fill="#111111" fontSize="8" letterSpacing="2" fontWeight="600">
          ABIR
        </text>
        <rect x="150" y="92" width="24" height="16" fill="#111111" />
        <rect x="136" y="110" width="52" height="92" rx="3" fill="#111827" stroke="#C9A45C" strokeWidth="1" />
        <text x="162" y="154" textAnchor="middle" fill="#FFFFFF" fontSize="8" letterSpacing="2" fontWeight="600">
          ABIR
        </text>
        <rect x="102" y="44" width="36" height="18" fill="#111111" />
        <text x="120" y="56" textAnchor="middle" fill="#FFFFFF" fontSize="6.5" letterSpacing="1.8">
          COFFRET
        </text>
      </svg>
    );
  }

  if (silhouette === "candle-vessel") {
    return (
      <svg viewBox="0 0 220 260" className={className} aria-label={name}>
        <ellipse cx="110" cy="236" rx="52" ry="8" fill="rgba(0,0,0,0.12)" />
        <path d="M110 42 Q118 58 110 72 Q102 58 110 42 Z" fill="#D4AF37" />
        <line x1="110" y1="72" x2="110" y2="86" stroke="#111111" strokeWidth="2" />
        <rect x="52" y="86" width="116" height="144" rx="4" fill={liquidColor} stroke="#111111" strokeWidth="1.5" />
        <rect x="74" y="124" width="72" height="58" fill="#FFFFFF" stroke="#111111" strokeWidth="0.9" />
        <text x="110" y="150" textAnchor="middle" fill="#111111" fontSize="13" letterSpacing="3.5" fontWeight="600">
          ABIR
        </text>
        <text x="110" y="166" textAnchor="middle" fill="#666666" fontSize="6" letterSpacing="1.8">
          BOUGIE PARFUMÉE
        </text>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 220 260" className={className} aria-label={name}>
      <ellipse cx="110" cy="236" rx="50" ry="8" fill="rgba(0,0,0,0.13)" />
      <rect x="86" y="24" width="48" height="36" rx="3" fill="#FAFAFA" stroke="#D4D4D8" strokeWidth="1.4" />
      <line x1="96" y1="24" x2="96" y2="60" stroke="#E4E4E7" strokeWidth="1" />
      <line x1="124" y1="24" x2="124" y2="60" stroke="#E4E4E7" strokeWidth="1" />
      <rect x="97" y="60" width="26" height="10" fill={accentColor} />
      <rect x="50" y="70" width="120" height="160" rx="7" fill="#FFFFFF" stroke="#D4D4D8" strokeWidth="2" />
      <rect x="58" y="82" width="104" height="136" rx="4" fill={liquidColor} fillOpacity="0.72" />
      <rect x="62" y="86" width="10" height="128" fill="#FFFFFF" fillOpacity="0.32" />
      <rect x="74" y="110" width="72" height="72" fill="#FFFFFF" stroke="#111111" strokeWidth="0.6" />
      <text x="110" y="130" textAnchor="middle" fill="#111111" fontSize="7.5" letterSpacing="1.5" fontWeight="500">
        N°1
      </text>
      <text x="110" y="148" textAnchor="middle" fill="#111111" fontSize="14.5" letterSpacing="3.8" fontWeight="600">
        ABIR
      </text>
      <text x="110" y="163" textAnchor="middle" fill="#666666" fontSize="5.8" letterSpacing="1.5">
        PARIS
      </text>
      <text x="110" y="174" textAnchor="middle" fill="#666666" fontSize="5" letterSpacing="1.2">
        EAU DE PARFUM
      </text>
    </svg>
  );
}

export function WinterHeroCanvas() {
  return (
    <div className="relative w-full h-[540px] sm:h-[665px] overflow-hidden bg-[#DCE8F2] select-none">
      <ParallaxFrame speed={0.14} baseScale={1.06} className="w-full h-full animate-abir-hero">
        <div className="relative w-full h-full">
          <Image
            src="/images/hero/abir-winter-hero.png"
            alt="ABIR N°1 Winter Fragrance Holiday Selection in Alpine Snow"
            fill
            priority
            sizes="100vw"
            className="object-cover object-bottom"
          />
        </div>
      </ParallaxFrame>
      {/* Subtle pale top gradient so overlay header & floating sub-nav remain crisp */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-[#DCE8F2]/65 via-[#DCE8F2]/25 to-transparent pointer-events-none"
      />
    </div>
  );
}

interface EditorialSnowSceneProps {
  imageSrc?: string;
  tint?: "sky" | "midnight" | "gold" | "frost";
  silhouette: BottleSilhouette;
  name: string;
  liquidColor: string;
  accentColor: string;
}

export function EditorialSnowScene({
  imageSrc,
  tint = "sky",
  silhouette,
  name,
  liquidColor,
  accentColor,
}: EditorialSnowSceneProps) {
  if (imageSrc) {
    return (
      <div className="relative w-full h-full overflow-hidden bg-[#DCE8F2]">
        <Image
          src={imageSrc}
          alt={name}
          fill
          sizes="(max-width: 768px) 100vw, 50vw"
          className="object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]"
        />
        {/* Soft upper scrim for legible top-left titles & top-right + button */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-white/55 via-white/15 to-transparent pointer-events-none"
        />
      </div>
    );
  }

  const bgGradient =
    tint === "midnight"
      ? "linear-gradient(180deg, #DDE6F0 0%, #EDF2F7 70%, #F7FAFC 100%)"
      : tint === "gold"
      ? "linear-gradient(180deg, #E2ECF5 0%, #F4EFE3 68%, #FAF8F2 100%)"
      : tint === "frost"
      ? "linear-gradient(180deg, #E6EEF6 0%, #F5F8FB 100%)"
      : "linear-gradient(180deg, #D8E6F3 0%, #EFF5FB 100%)";

  return (
    <div
      className="relative w-full h-full flex items-center justify-center overflow-hidden"
      style={{ background: bgGradient }}
    >
      <svg
        viewBox="0 0 600 700"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <path d="M-40 620 L190 280 L430 620 Z" fill="#FFFFFF" fillOpacity="0.65" />
        <path d="M260 620 L480 240 L680 620 Z" fill="#D5E3F0" fillOpacity="0.45" />
        <path d="M0 570 Q300 540 600 570 L600 700 L0 700 Z" fill="#FFFFFF" fillOpacity="0.92" />
      </svg>

      <div className="relative z-10 pt-10 transition-transform duration-700 group-hover:scale-[1.03]">
        <StudioFlaconSvg
          silhouette={silhouette}
          name={name}
          liquidColor={liquidColor}
          accentColor={accentColor}
          className="w-48 h-64 sm:w-64 sm:h-80 drop-shadow-[0_24px_40px_rgba(0,0,0,0.14)]"
        />
      </div>
    </div>
  );
}
