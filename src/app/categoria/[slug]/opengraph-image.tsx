import { notFound } from "next/navigation";
import { getCategory } from "@/lib/catalog/repository";
import { catalogShareImage, shareSize } from "@/lib/catalog/share-image";

export const alt = "Capa de uma categoria do Magazine Cazé";
export const size = shareSize;
export const contentType = "image/png";
export const runtime = "nodejs";
export const revalidate = 300;

export default async function CategoryOpenGraph({ params }: { params: Promise<{ slug: string }> }) {
  const category = await getCategory((await params).slug);
  if (!category) notFound();
  return catalogShareImage({ title: category.name, label: "Categoria", theme: category.theme, icon: category.icon });
}
