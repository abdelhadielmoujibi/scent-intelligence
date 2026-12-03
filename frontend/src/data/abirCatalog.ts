export type AbirCategory =
  | "FRAGRANCE"
  | "OUD & EXTRAITS"
  | "HOME & CANDLES"
  | "HOLIDAY SETS";

export type BottleSilhouette =
  | "classic-square"
  | "tall-eaux"
  | "round-aura"
  | "noir-monolith"
  | "gift-coffret"
  | "candle-vessel"
  | "crush-box";

export type ProductGender = "MEN" | "WOMEN" | "UNISEX";

export interface ProductSize {
  label: string;
  price: number;
}

export interface AbirProduct {
  id: string;
  backendId?: number;
  name: string;
  brand: string;
  subtitle: string;
  category: AbirCategory;
  badge?: "NEW" | "LIMITED EDITION";
  price: number;
  original_price?: number;
  volume_ml: number;
  gender: ProductGender;
  fragrance_family: string;
  concentration: string;
  stock: number;
  sizes: ProductSize[];
  isLargeFeature?: boolean;
  winterSceneTint?: "sky" | "midnight" | "gold" | "frost";
  silhouette: BottleSilhouette;
  studioImage?: string;
  editorialImage?: string;
  featureCardImage?: string;
  liquidColor: string;
  accentColor: string;
  recipientTag: "For Her" | "For Him" | "For Anyone";
  moodTag: "Floral" | "Woody & Oud" | "Fresh & Citrus" | "Ambery";
  description: string;
  inspiration: string;
  notes: {
    top: string[];
    heart: string[];
    base: string[];
  };
}

export const ABIR_PRODUCTS: AbirProduct[] = [
  {
    id: "abir-st-moritz",
    backendId: 1,
    name: "ABIR – ST. MORITZ",
    brand: "ABIR",
    subtitle: "LES EAUX D’ABIR · EAU DE TOILETTE SPRAY",
    category: "FRAGRANCE",
    badge: "NEW",
    price: 172,
    original_price: 190,
    volume_ml: 125,
    gender: "UNISEX",
    fragrance_family: "Citrus Woody",
    concentration: "EDT",
    stock: 24,
    sizes: [
      { label: "1.7 FL. OZ.", price: 138 },
      { label: "4.2 FL. OZ.", price: 172 },
    ],
    isLargeFeature: true,
    winterSceneTint: "sky",
    silhouette: "tall-eaux",
    studioImage: "/images/products/abir-st-moritz.png",
    editorialImage: "/images/featured/abir-st-moritz-snow.png",
    featureCardImage: "/images/editorial/abir-st-moritz-editorial.png",
    liquidColor: "#E8CB8B",
    accentColor: "#111111",
    recipientTag: "For Anyone",
    moodTag: "Fresh & Citrus",
    description:
      "Crisp alpine air infused with frosted Calabrian citron, white cedar needles, and luminous solar neroli over a sheer skin-musk drydown.",
    inspiration:
      "Inspired by crisp winter mornings in high-altitude snowfields where sunlight refracts off ice.",
    notes: {
      top: ["Frosted Citron", "Alpine Juniper", "Bitter Petitgrain"],
      heart: ["White Tea", "Damask Neroli", "Iris Root"],
      base: ["Atlas Cedar", "Mineral Musk", "Ambrette"],
    },
  },
  {
    id: "abir-crush-absolu",
    backendId: 2,
    name: "ABIR VELVET CRUSH ABSOLU",
    brand: "ABIR",
    subtitle: "AMBERY · INTENSE",
    category: "FRAGRANCE",
    price: 195,
    volume_ml: 100,
    gender: "WOMEN",
    fragrance_family: "Ambery Floral",
    concentration: "EDP",
    stock: 18,
    sizes: [
      { label: "1.7 FL. OZ.", price: 162 },
      { label: "3.4 FL. OZ.", price: 195 },
    ],
    silhouette: "crush-box",
    studioImage: "/images/products/abir-crush-absolu.png",
    liquidColor: "#E28E76",
    accentColor: "#B88A38",
    recipientTag: "For Her",
    moodTag: "Ambery",
    description:
      "A sensual, enveloping holiday edition blending velvety Taif rose petals with spiced mandarin peel and roasted Madagascar vanilla bean.",
    inspiration:
      "Presented in a sculpted holiday gold-leaf sleeve embossed with alpine motifs.",
    notes: {
      top: ["Blood Mandarin", "Pink Pepper", "Bergamot"],
      heart: ["Taif Rose Absolute", "Orange Blossom", "Jasmine"],
      base: ["Patchouli Heart", "Roasted Vanilla", "Tonka Bean"],
    },
  },
  {
    id: "abir-velvet",
    backendId: 3,
    name: "ABIR VELVET",
    brand: "ABIR",
    subtitle: "EAU DE PARFUM SPRAY",
    category: "FRAGRANCE",
    price: 185,
    volume_ml: 100,
    gender: "WOMEN",
    fragrance_family: "Floral Chypre",
    concentration: "EDP",
    stock: 30,
    sizes: [
      { label: "1.7 FL. OZ.", price: 145 },
      { label: "3.4 FL. OZ.", price: 185 },
      { label: "6.8 FL. OZ.", price: 255 },
    ],
    silhouette: "classic-square",
    liquidColor: "#DF9A87",
    accentColor: "#111111",
    recipientTag: "For Her",
    moodTag: "Floral",
    description:
      "Irresistible amber-floral radiance. Sparkling Sicilian orange opens onto an airy veil of Turkish rose, vetiver, and luminous white musk.",
    inspiration:
      "The timeless signature of the House of ABIR—bold, sunlit, and effortlessly refined.",
    notes: {
      top: ["Sicilian Orange", "Calabrian Bergamot"],
      heart: ["May Rose", "Jasmine Sambac", "Ylang-Ylang"],
      base: ["Indonesian Patchouli", "Haitian Vetiver", "White Musk"],
    },
  },
  {
    id: "aura-splendide",
    backendId: 4,
    name: "AURA D’ABIR SPLENDIDE",
    brand: "ABIR",
    subtitle: "EAU DE PARFUM SPRAY",
    category: "FRAGRANCE",
    price: 178,
    volume_ml: 100,
    gender: "WOMEN",
    fragrance_family: "Floral Fruity",
    concentration: "EDP",
    stock: 21,
    sizes: [
      { label: "1.7 FL. OZ.", price: 142 },
      { label: "3.4 FL. OZ.", price: 178 },
    ],
    silhouette: "round-aura",
    liquidColor: "#CDB4E8",
    accentColor: "#7C6899",
    recipientTag: "For Her",
    moodTag: "Floral",
    description:
      "A radiant floral-fruity constellation of wild raspberry, Florentine iris, and warm violet woods housed in a circular jewel flacon.",
    inspiration:
      "Celebrates spontaneous joy and luminous presence during festive winter evenings.",
    notes: {
      top: ["Wild Raspberry", "White Peach", "Mandarin"],
      heart: ["Florentine Iris", "Rose Geranium", "Violet"],
      base: ["White Cedar", "Clean Musk"],
    },
  },
  {
    id: "noir-de-abir",
    backendId: 5,
    name: "NOIR DE ABIR",
    brand: "ABIR",
    subtitle: "EAU DE PARFUM SPRAY",
    category: "FRAGRANCE",
    price: 165,
    volume_ml: 100,
    gender: "MEN",
    fragrance_family: "Woody Aromatic",
    concentration: "EDP",
    stock: 27,
    sizes: [
      { label: "1.7 FL. OZ.", price: 135 },
      { label: "3.4 FL. OZ.", price: 165 },
      { label: "5.0 FL. OZ.", price: 210 },
    ],
    silhouette: "noir-monolith",
    liquidColor: "#131826",
    accentColor: "#C9A45C",
    recipientTag: "For Him",
    moodTag: "Woody & Oud",
    description:
      "Deep, aromatic woody intensity built on incense-laced sandalwood, warm ambergris, ginger zest, and smoked New Caledonian cedar.",
    inspiration:
      "Cut from deep midnight-blue glass for quiet strength and unmistakable depth.",
    notes: {
      top: ["Grapefruit Zest", "Madagascar Ginger", "Coriander"],
      heart: ["Nutmeg", "Frankincense", "Dry Melon Accord"],
      base: ["New Caledonian Sandalwood", "Amberwood", "Labdanum"],
    },
  },
  {
    id: "abir-no-1-edp",
    backendId: 6,
    name: "ABIR N°1",
    brand: "ABIR",
    subtitle: "EAU DE PARFUM SPRAY",
    category: "FRAGRANCE",
    badge: "LIMITED EDITION",
    price: 190,
    original_price: 210,
    volume_ml: 100,
    gender: "WOMEN",
    fragrance_family: "Floral Aldehyde",
    concentration: "EDP",
    stock: 14,
    sizes: [
      { label: "1.7 FL. OZ.", price: 152 },
      { label: "3.4 FL. OZ.", price: 190 },
    ],
    isLargeFeature: true,
    winterSceneTint: "gold",
    silhouette: "classic-square",
    editorialImage: "/images/featured/abir-no1-snow.png",
    liquidColor: "#E4C15A",
    accentColor: "#B88A38",
    recipientTag: "For Her",
    moodTag: "Floral",
    description:
      "The iconic ABIR floral aldehyde composition—Grasse jasmine, May rose, creamy sandalwood, and radiant vanilla dressed for winter.",
    inspiration:
      "Resting atop golden alpine snow in its collector-edition white silk and gold packaging.",
    notes: {
      top: ["Neroli", "Ylang-Ylang", "Aldehydes"],
      heart: ["Grasse Jasmine", "May Rose", "Orris"],
      base: ["Mysore Sandalwood", "Vetiver", "Bourbon Vanilla"],
    },
  },
  {
    id: "noir-exclusif-coffret",
    backendId: 7,
    name: "NOIR DE ABIR L’EXCLUSIF LE COFFRET",
    brand: "ABIR",
    subtitle: "LIMITED-EDITION DUO PRESENTATION BOX",
    category: "HOLIDAY SETS",
    badge: "LIMITED EDITION",
    price: 395,
    original_price: 430,
    volume_ml: 200,
    gender: "MEN",
    fragrance_family: "Woody Oud",
    concentration: "PARFUM",
    stock: 7,
    sizes: [{ label: "DUO COFFRET (2 × 3.4 FL. OZ.)", price: 395 }],
    silhouette: "gift-coffret",
    studioImage: "/images/editorial/noir-exclusif-coffret-editorial.png",
    editorialImage: "/images/editorial/noir-exclusif-coffret-editorial.png",
    featureCardImage: "/images/editorial/noir-exclusif-coffret-editorial.png",
    liquidColor: "#0E1320",
    accentColor: "#C9A45C",
    recipientTag: "For Him",
    moodTag: "Woody & Oud",
    description:
      "A bespoke obsidian double-door presentation chest housing Noir de ABIR Extrait alongside the Eau de Parfum collector flacon.",
    inspiration:
      "Designed as a permanent architectural keepsake with engraved brushed-gold ABIR medallions.",
    notes: {
      top: ["Black Cardamom", "Bergamot Peel"],
      heart: ["Smoked Leather", "Hojari Frankincense"],
      base: ["Aged Assam Oud", "Sandalwood", "Amber"],
    },
  },
  {
    id: "noir-de-abir-exclusif",
    backendId: 8,
    name: "NOIR DE ABIR L’EXCLUSIF",
    brand: "ABIR",
    subtitle: "PARFUM EXTRAIT SPRAY",
    category: "OUD & EXTRAITS",
    price: 275,
    volume_ml: 100,
    gender: "MEN",
    fragrance_family: "Smoked Oud",
    concentration: "PARFUM",
    stock: 11,
    sizes: [
      { label: "2.0 FL. OZ.", price: 225 },
      { label: "3.4 FL. OZ.", price: 275 },
    ],
    isLargeFeature: true,
    winterSceneTint: "midnight",
    silhouette: "noir-monolith",
    editorialImage: "/images/featured/noir-exclusif-snow.png",
    liquidColor: "#090B12",
    accentColor: "#D4AF37",
    recipientTag: "For Him",
    moodTag: "Woody & Oud",
    description:
      "High-concentration 34% extrait marrying smoky oud wood, warm amber-resin, and crisp silver birch.",
    inspiration:
      "Our highest concentration expression of dark wood and winter evening light.",
    notes: {
      top: ["Black Saffron", "Cold Peppermint", "Bergamot"],
      heart: ["Somali Myrrh", "Leather", "Geranium"],
      base: ["Pure Agarwood", "Labdanum", "Sandalwood"],
    },
  },
  {
    id: "oud-royal-extrait",
    backendId: 9,
    name: "ABIR OUD ROYAL",
    brand: "ABIR",
    subtitle: "EXTRAIT DE PARFUM · ASSAM & GRASSE",
    category: "OUD & EXTRAITS",
    price: 295,
    volume_ml: 100,
    gender: "UNISEX",
    fragrance_family: "Oriental Oud",
    concentration: "PARFUM",
    stock: 9,
    sizes: [
      { label: "1.7 FL. OZ.", price: 240 },
      { label: "3.4 FL. OZ.", price: 295 },
    ],
    silhouette: "classic-square",
    liquidColor: "#B76E2E",
    accentColor: "#B88A38",
    recipientTag: "For Anyone",
    moodTag: "Woody & Oud",
    description:
      "Rare wild-harvested agarwood balanced by golden saffron threads, velvet Damascus rose, and resinous ambergris.",
    inspiration:
      "Honoring the Arabic meaning of Abir—an unforgettable trail of precious woods.",
    notes: {
      top: ["Red Saffron", "Cardamom Pod"],
      heart: ["Damask Rose", "Olibanum"],
      base: ["Cambodian Oud", "Ambergris", "Benzoin"],
    },
  },
  {
    id: "hojari-sacred",
    backendId: 10,
    name: "HOJARI SACRED EXTRAIT",
    brand: "ABIR",
    subtitle: "BOSWELLIA SACRA · DHOFAR RESERVE",
    category: "OUD & EXTRAITS",
    price: 260,
    volume_ml: 100,
    gender: "UNISEX",
    fragrance_family: "Resinous Amber",
    concentration: "PARFUM",
    stock: 15,
    sizes: [
      { label: "1.7 FL. OZ.", price: 215 },
      { label: "3.4 FL. OZ.", price: 260 },
    ],
    silhouette: "tall-eaux",
    liquidColor: "#D9A84E",
    accentColor: "#B88A38",
    recipientTag: "For Anyone",
    moodTag: "Ambery",
    description:
      "Translucent green frankincense tears distilled over warm Somali myrrh, wild honeyed labdanum, and dry cypress.",
    inspiration:
      "Sourced from southern Oman and macerated in Grasse oak casks.",
    notes: {
      top: ["Green Hojari", "Elemi", "Sicilian Lemon"],
      heart: ["Somali Myrrh", "Cypress"],
      base: ["Golden Labdanum", "Tonka", "Cedar"],
    },
  },
  {
    id: "twist-and-spray-set",
    backendId: 11,
    name: "ABIR TWIST & SPRAY SET",
    brand: "ABIR",
    subtitle: "3.4 FL. OZ. EAU DE PARFUM & PURSE SPRAY",
    category: "HOLIDAY SETS",
    price: 228,
    volume_ml: 120,
    gender: "WOMEN",
    fragrance_family: "Floral Aldehyde",
    concentration: "EDP",
    stock: 16,
    sizes: [{ label: "GIFT SET (3.4 + 0.7 FL. OZ.)", price: 228 }],
    silhouette: "crush-box",
    liquidColor: "#E5C97B",
    accentColor: "#B88A38",
    recipientTag: "For Her",
    moodTag: "Floral",
    description:
      "A festive white-and-gold embossed holiday coffret pairing the signature 3.4 fl. oz. ABIR N°1 flacon with a refillable travel atomizer.",
    inspiration:
      "Wrapped for effortless holiday gifting from day one.",
    notes: {
      top: ["Aldehydes", "Neroli", "Bergamot"],
      heart: ["Grasse Jasmine", "May Rose"],
      base: ["Sandalwood", "Vanilla"],
    },
  },
  {
    id: "bougie-dhiver",
    backendId: 12,
    name: "ABIR BOUGIE D’HIVER",
    brand: "ABIR",
    subtitle: "SCENTED PORCELAIN CANDLE · 280G",
    category: "HOME & CANDLES",
    price: 98,
    volume_ml: 280,
    gender: "UNISEX",
    fragrance_family: "Woody Smoke",
    concentration: "EDC",
    stock: 32,
    sizes: [{ label: "280G / 65 HR BURN", price: 98 }],
    silhouette: "candle-vessel",
    liquidColor: "#F2EFE9",
    accentColor: "#B88A38",
    recipientTag: "For Anyone",
    moodTag: "Woody & Oud",
    description:
      "Hand-poured botanical wax in matte Limoges porcelain, scenting winter interiors with roasted fig, atlas cedar, and smoked myrrh.",
    inspiration:
      "Brings the warm hearth of a snowbound chalet into any room.",
    notes: {
      top: ["Black Fig Leaf", "Clove"],
      heart: ["Smoked Cedar", "Oolong Tea"],
      base: ["Myrrh", "Beeswax", "Guaiac Wood"],
    },
  },
  {
    id: "discovery-wardrobe",
    backendId: 13,
    name: "ABIR COFFRET DÉCOUVERTE",
    brand: "ABIR",
    subtitle: "5 × 10 ML SIGNATURE FRAGRANCE WARDROBE",
    category: "HOLIDAY SETS",
    price: 160,
    volume_ml: 50,
    gender: "UNISEX",
    fragrance_family: "Discovery Set",
    concentration: "EDP",
    stock: 22,
    sizes: [{ label: "5 × 10 ML MINIATURE SET", price: 160 }],
    silhouette: "gift-coffret",
    liquidColor: "#E3C37A",
    accentColor: "#B88A38",
    recipientTag: "For Anyone",
    moodTag: "Fresh & Citrus",
    description:
      "Five miniature crystal flacons showcasing ABIR N°1, Noir de ABIR, ABIR Velvet, ABIR – St. Moritz, and Oud Royal inside an ivory keepsake box.",
    inspiration:
      "The ideal introduction to the House of ABIR or a refined winter travel wardrobe.",
    notes: {
      top: ["Bergamot", "Saffron", "Citron"],
      heart: ["Taif Rose", "Grasse Jasmine", "Iris"],
      base: ["Assam Oud", "Sandalwood", "White Musk"],
    },
  },
  {
    id: "bakhoor-amber-candle",
    backendId: 14,
    name: "AMBRE & BAKHOOR CANDLE",
    brand: "ABIR",
    subtitle: "ARTISANAL HOME VESSEL · 300G",
    category: "HOME & CANDLES",
    price: 112,
    volume_ml: 300,
    gender: "UNISEX",
    fragrance_family: "Ambery Incense",
    concentration: "EDC",
    stock: 19,
    sizes: [{ label: "300G / 70 HR BURN", price: 112 }],
    silhouette: "candle-vessel",
    liquidColor: "#141414",
    accentColor: "#C9A45C",
    recipientTag: "For Anyone",
    moodTag: "Ambery",
    description:
      "Deep black glass candle diffusing dark amber, roasted benzoin tears, and subtle agarwood smoke.",
    inspiration:
      "Crafted in collaboration with traditional Middle Eastern incense houses and Grasse wax artisans.",
    notes: {
      top: ["Nutmeg", "Cinnamon Bark"],
      heart: ["Bakhoor Smoke", "Damask Rose"],
      base: ["Dark Amber", "Benzoin", "Oud"],
    },
  },
  {
    id: "mist-cachemire",
    backendId: 15,
    name: "BRUME DE CACHEMIRE",
    brand: "ABIR",
    subtitle: "LINEN & ROOM PERFUME MIST · 150 ML",
    category: "HOME & CANDLES",
    price: 84,
    volume_ml: 150,
    gender: "UNISEX",
    fragrance_family: "Musk Floral",
    concentration: "EDC",
    stock: 25,
    sizes: [{ label: "5.0 FL. OZ.", price: 84 }],
    silhouette: "tall-eaux",
    liquidColor: "#E5E2DC",
    accentColor: "#111111",
    recipientTag: "For Anyone",
    moodTag: "Fresh & Citrus",
    description:
      "Delicate textile fragrance formulated for wool throws, pillowcases, and curtains—leaving a quiet veil of Florentine orris and neroli.",
    inspiration:
      "Softens winter evenings with clean pressed-linen radiance.",
    notes: {
      top: ["Tunisian Neroli", "Aldehydes"],
      heart: ["Orris Butter", "White Peony"],
      base: ["Cashmeran", "White Musk"],
    },
  },
  {
    id: "duo-coffret-noir-n1",
    backendId: 16,
    name: "LE COFFRET N°1 & NOIR",
    brand: "ABIR",
    subtitle: "HIS & HERS HOLIDAY COLLECTOR SET",
    category: "HOLIDAY SETS",
    badge: "LIMITED EDITION",
    price: 335,
    original_price: 355,
    volume_ml: 200,
    gender: "UNISEX",
    fragrance_family: "Floral & Woody Duo",
    concentration: "EDP",
    stock: 8,
    sizes: [{ label: "2 × 3.4 FL. OZ. GIFT BOX", price: 335 }],
    silhouette: "gift-coffret",
    liquidColor: "#DFBE68",
    accentColor: "#B88A38",
    recipientTag: "For Anyone",
    moodTag: "Ambery",
    description:
      "Our two house icons—ABIR N°1 Eau de Parfum and Noir de ABIR—framed side by side in a gold-trimmed winter presentation chest.",
    inspiration:
      "Created for unforgettable shared holiday milestones.",
    notes: {
      top: ["Aldehydes", "Grapefruit", "Bergamot"],
      heart: ["Jasmine", "Ginger", "May Rose"],
      base: ["Sandalwood", "Cedar", "Vanilla"],
    },
  },
];

export const HOLIDAY_CATEGORIES: {
  label: AbirCategory;
  caption: string;
  tint: "gold" | "midnight" | "frost" | "sky";
  silhouette: BottleSilhouette;
  imageSrc?: string;
}[] = [
  {
    label: "FRAGRANCE",
    caption: "Iconic Sprays & Floral Extraits",
    tint: "gold",
    silhouette: "classic-square",
    imageSrc: "/images/featured/abir-no1-snow.png",
  },
  {
    label: "OUD & EXTRAITS",
    caption: "High-Concentration Reserves",
    tint: "midnight",
    silhouette: "noir-monolith",
    imageSrc: "/images/featured/noir-exclusif-snow.png",
  },
  {
    label: "HOME & CANDLES",
    caption: "Porcelain Vessels & Linen Mists",
    tint: "frost",
    silhouette: "candle-vessel",
  },
  {
    label: "HOLIDAY SETS",
    caption: "Limited-Edition Gift Coffrets",
    tint: "sky",
    silhouette: "gift-coffret",
    imageSrc: "/images/editorial/noir-exclusif-coffret-editorial.png",
  },
];
