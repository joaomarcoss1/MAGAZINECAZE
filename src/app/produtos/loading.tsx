import { ProductCardSkeleton } from "@/components/product/product-card";

export default function Loading() {
  return (
    <div className="container-page py-8">
      <div className="skeleton mb-6 h-8 w-64 rounded-lg" />
      <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
        <div className="skeleton hidden h-96 rounded-2xl lg:block" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => <ProductCardSkeleton key={i} />)}
        </div>
      </div>
    </div>
  );
}
