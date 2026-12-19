import "server-only";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { store } from "@/lib/config";
import { Icon } from "@/components/ui/icon";
import { catalogImageSource } from "./image-origins";
import { maxImageBytes, normalizeCatalogImage } from "./normalize-image";
import type { CoverTheme } from "./types";

const palette: Record<CoverTheme, [string, string]> = {
  atlantico: ["#0c385b", "#ffdb6e"], noite: ["#061b2d", "#ffdb6e"],
  caja: ["#71350d", "#ffdb6e"], sol: ["#90320f", "#fedc86"],
  mandacaru: ["#175641", "#dfeb9a"], coral: ["#8b302b", "#ffdaaf"],
};

export const shareSize = { width: 1200, height: 630 };

async function productPhoto(raw?: string | null) {
  const image = catalogImageSource(raw);
  if (!image) return null;
  try {
    const response = await fetch(image.url, { redirect: "error", signal: AbortSignal.timeout(3500), next: { revalidate: 300 } });
    if (!response.ok || !response.body || Number(response.headers.get("content-length")) > maxImageBytes) return null;
    const chunks: Buffer[] = [];
    const reader = response.body.getReader();
    let bytes = 0;
    try {
      for (;;) {
        const chunk = await reader.read();
        if (chunk.done) break;
        bytes += chunk.value.length;
        if (bytes > maxImageBytes) return null;
        chunks.push(Buffer.from(chunk.value));
      }
    } finally {
      await reader.cancel().catch(() => {});
      reader.releaseLock();
    }
    const picture = await sharp(await normalizeCatalogImage(Buffer.concat(chunks)))
      .resize({ width: 460, height: 440, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 84 }).toBuffer();
    return "data:image/jpeg;base64," + picture.toString("base64");
  } catch {
    return null;
  }
}

export async function catalogShareImage(options: { title: string; label: string; theme: CoverTheme; icon: string; image?: string | null }) {
  const [background, accent] = palette[options.theme] ?? palette.atlantico;
  const image = await productPhoto(options.image);
  const title = Array.from(options.title.trim()).slice(0, 108).join("");
  const textSize = title.length > 65 ? 56 : title.length > 38 ? 64 : 74;

  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", background, color: "#fff", padding: 60, alignItems: "center", gap: 48 }}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 600, height: "100%" }}>
        <span style={{ color: accent, fontSize: 27, fontWeight: 700 }}>{store.name}</span>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <span style={{ color: accent, fontSize: 22 }}>{options.label}</span>
          <span style={{ fontWeight: 700, fontSize: textSize, lineHeight: 1.04, maxHeight: 265, overflow: "hidden" }}>{title}</span>
        </div>
        <div style={{ width: 92, height: 7, borderRadius: 5, background: accent }} />
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 420, height: 480, borderRadius: 32,
        background: image ? "#fcfaf6" : "#ffffff19", border: "1px solid #ffffff40", color: accent, overflow: "hidden" }}>
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" width={400} height={438} style={{ objectFit: "contain" }} />
        ) : (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 250, height: 250,
            border: "2px solid " + accent, borderRadius: 150 }}>
            <Icon name={options.icon} size={112} />
          </div>
        )}
      </div>
    </div>,
    shareSize,
  );
}
