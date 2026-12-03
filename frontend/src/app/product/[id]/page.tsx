import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ABIR_PRODUCTS } from "@/data/abirCatalog";
import { ProductDetailClient } from "@/components/ProductDetailClient";

export function generateStaticParams(): { id: string }[] {
  return ABIR_PRODUCTS.map((p) => ({ id: p.id }));
}

async function ProductResolver({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const product = ABIR_PRODUCTS.find((p) => p.id === id);
  if (!product) notFound();

  const related = ABIR_PRODUCTS.filter((p) => p.id !== product.id).slice(0, 4);

  return <ProductDetailClient product={product} related={related} />;
}

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <ProductResolver params={params} />
    </Suspense>
  );
}
