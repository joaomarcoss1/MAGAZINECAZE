import { notFound } from "next/navigation";
import { getProductBySlug } from "@/lib/catalog/repository";
import { catalogShareImage, shareSize } from "@/lib/catalog/share-image";
import { productTypeLabel } from "@/lib/catalog/types";

export const alt = "Capa de um produto do Magazine Cazé";
export const size = shareSize;
export const contentType = "image/png";
export const runtime = "nodejs";
export const revalidate = 300;

export default async function ProductOpenGraph({ params }: { params: Promise<{ slug: string }> }) {
  const product = await getProductBySlug((await params).slug);
  if (!product) notFound();
  return catalogShareImage({
    title: product.title, label: productTypeLabel[product.type], theme: product.coverTheme, icon: product.coverIcon,
    image: product.imageUrl,
  });
}
