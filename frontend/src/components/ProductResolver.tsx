"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ABIR_PRODUCTS, AbirProduct } from "@/data/abirCatalog";
import { BackendProductRow, toStorefrontProduct } from "@/data/catalogAdapter";
import { ProductDetailClient } from "@/components/ProductDetailClient";

export function ProductResolver({ id }: { id: string }) {
  const [product, setProduct] = useState<AbirProduct | null>(null);
  const [related, setRelated] = useState<AbirProduct[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "not-found">("loading");
  const [catalogSource, setCatalogSource] = useState<"backend" | "demo">("backend");

  useEffect(() => {
    let active = true;
    const sample = ABIR_PRODUCTS.find((item) => item.id === id);
    const isNumericId = /^\d+$/.test(id);

    const loadProduct = async () => {
      try {
        // Resolve slugs against the live catalog instead of assuming the
        // demo catalog's sample IDs match the database.
        const catalogResponse = await fetch("/api/catalog/products", { cache: "no-store" });
        if (catalogResponse.ok) {
          const catalogData = await catalogResponse.json();
          const rows: BackendProductRow[] = Array.isArray(catalogData)
            ? catalogData
            : Array.isArray(catalogData?.results)
              ? catalogData.results
              : [];
          let row = rows.find((item) =>
            isNumericId ? String(item.id) === id : item.slug?.toLowerCase() === id.toLowerCase()
          );
          if (!row && isNumericId) {
            const productResponse = await fetch(`/api/catalog/products/${id}`, { cache: "no-store" });
            if (productResponse.ok) row = (await productResponse.json()) as BackendProductRow;
          }
          if (!active) return;
          if (!row) {
            setState("not-found");
            return;
          }
          const current = row;
          setProduct(toStorefrontProduct(current));
          setRelated(rows.filter((item) => item.id !== current.id).slice(0, 4).map(toStorefrontProduct));
          setCatalogSource("backend");
          setState("ready");
          return;
        }
      } catch {
        // Use the local sample only when the backend cannot be reached.
      }

      if (sample && active) {
        setProduct(sample);
        setRelated(ABIR_PRODUCTS.filter((item) => item.id !== sample.id).slice(0, 4));
        setCatalogSource("demo");
        setState("ready");
      } else if (active) {
        setState("not-found");
      }
    };

    void loadProduct();
    return () => {
      active = false;
    };
  }, [id]);

  if (state === "loading") {
    return <div className="min-h-screen bg-white" aria-label="Loading product" />;
  }
  if (!product) {
    return (
      <main className="min-h-screen grid place-items-center px-6 text-center">
        <div className="space-y-4">
          <h1 className="text-xl uppercase tracking-[0.14em]">Product unavailable</h1>
          <Link href="/" className="text-xs underline">Return to the catalog</Link>
        </div>
      </main>
    );
  }
  return (
    <>
      {catalogSource === "demo" && (
        <p role="status" className="bg-[#FFF8EB] px-4 py-3 text-center text-[10px] uppercase tracking-[0.14em] text-[#8A5B24]">
          Demo product details - backend catalog unavailable; price and stock are not live
        </p>
      )}
      <ProductDetailClient product={product} related={related} />
    </>
  );
}
