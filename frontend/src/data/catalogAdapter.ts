import { ABIR_PRODUCTS, AbirProduct } from "@/data/abirCatalog";

export interface BackendProductRow {
  id: number;
  slug: string;
  category_name?: string;
  brand: string;
  name: string;
  description?: string;
  price: string | number;
  original_price?: string | number | null;
  volume_ml: number;
  gender: "MEN" | "WOMEN" | "UNISEX";
  fragrance_family?: string;
  concentration?: string;
  stock: number;
}

function asNumber(value: string | number | null | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function toStorefrontProduct(row: BackendProductRow): AbirProduct {
  // Match artwork/notes by slug (then name). Never by numeric ID: database IDs
  // depend on insertion order and differ from the demo catalog's sample IDs.
  const slug = row.slug?.toLowerCase();
  const template =
    (slug ? ABIR_PRODUCTS.find((product) => product.id.toLowerCase() === slug) : undefined) ??
    ABIR_PRODUCTS.find((product) => product.name.toLowerCase() === row.name.toLowerCase());
  const price = asNumber(row.price, template?.price ?? 0);
  const volume = row.volume_ml || template?.volume_ml || 0;
  const concentration = row.concentration || template?.concentration || "Fragrance";
  const sizeLabel = `${volume} ML - ${concentration}`;

  return {
    ...(template ?? {
      silhouette: "classic-square" as const,
      liquidColor: "#D8C49A",
      accentColor: "#B88A38",
      recipientTag: row.gender === "MEN" ? "For Him" : row.gender === "WOMEN" ? "For Her" : "For Anyone",
      moodTag: "Ambery" as const,
      notes: { top: [], heart: [], base: [] },
      inspiration: "A creation from the House of ABIR.",
    }),
    id: template?.id ?? String(row.id),
    backendId: row.id,
    name: row.name,
    brand: row.brand,
    subtitle: `${concentration} - ${volume} ML`,
    category: row.category_name || template?.category || "Fragrance",
    price,
    original_price: row.original_price == null ? template?.original_price : asNumber(row.original_price, price),
    volume_ml: volume,
    gender: row.gender,
    fragrance_family: row.fragrance_family || template?.fragrance_family || "",
    concentration,
    stock: row.stock,
    sizes: [{ label: sizeLabel, price }],
    description: row.description || template?.description || "",
    inspiration: template?.inspiration || row.description || "A creation from the House of ABIR.",
    studioImage: template?.studioImage,
    editorialImage: template?.editorialImage,
    featureCardImage: template?.featureCardImage,
  };
}
