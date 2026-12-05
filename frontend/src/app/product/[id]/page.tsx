import { Suspense } from "react";
import { ABIR_PRODUCTS } from "@/data/abirCatalog";
import { ProductResolver } from "@/components/ProductResolver";

export function generateStaticParams(): { id: string }[] {
  return ABIR_PRODUCTS.map((p) => ({ id: p.id }));
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <ProductResolver id={id} />
    </Suspense>
  );
}
