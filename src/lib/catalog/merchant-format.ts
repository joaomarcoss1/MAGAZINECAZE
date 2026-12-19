import { csvCell } from "../csv";

export type MerchantRow = {
  id: string; slug: string; title: string; description: string; image_url: string;
  price_cents: number; stock: number; brand: string; condition: "new" | "used" | "refurbished"; gtin: string | null;
};
export type MerchantFormat = "google" | "meta";

const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };

export function merchantXml(text: string) {
  return Array.from(text).filter((char) => {
    const code = char.codePointAt(0)!;
    return code === 9 || code === 10 || code === 13 || code >= 32 && !(code >= 55296 && code <= 57343) && code !== 65534 && code !== 65535;
  }).join("").replace(/[&<>"']/g, (char) => entities[char]);
}

export function merchantGtin(value: string) {
  if (!/^(?:\d{8}|\d{12,14})$/.test(value)) return false;
  const digits = Array.from(value, Number).reverse();
  return digits.reduce((sum, digit, i) => sum + digit * (i % 2 === 0 ? 1 : 3), 0) % 10 === 0 && digits.some((n) => n !== 0);
}

const normalize = (text: string, max: number) => Array.from(text.trim().replace(/\s+/g, " ")).slice(0, max).join("");

export function merchantItem(row: MerchantRow, format: MerchantFormat, origin: string, image: string) {
  const supported = format === "google" ? /\.(?:jpe?g|webp|png|gif|bmp|tiff?)$/i : /\.(?:jpe?g|png|gif)$/i;
  if (!supported.test(new URL(image).pathname)) return "";
  const title = normalize(row.title, 150);
  const description = normalize(row.description, 5000);
  if (!title || !description) return "";
  const link = new URL("/produto/" + encodeURIComponent(row.slug), origin).href;
  const availability = row.stock > 0 ? "in stock" : "out of stock";
  const price = (row.price_cents / 100).toFixed(2) + " BRL";
  const gtin = row.gtin && merchantGtin(row.gtin) ? row.gtin : "";
  if (format === "meta") {
    return [row.id, title, description, availability, row.condition, price, link, image, row.brand, gtin]
      .map(csvCell).join(",") + "\r\n";
  }

  const data = { id: row.id, title, description, availability: availability.replaceAll(" ", "_"),
    condition: row.condition, price, link, image_link: image, brand: row.brand, gtin };
  return "<item>" + Object.entries(data).filter(([, value]) => value).map(([field, value]) =>
    "<g:" + field + ">" + merchantXml(value) + "</g:" + field + ">",
  ).join("") + "</item>\n";
}
