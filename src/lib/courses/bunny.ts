import { createHash } from "node:crypto";
import { z } from "zod";

export function bunnyPlayerUrl(id: string | null, env: Record<string, string | undefined> = process.env, now = Date.now(), accessUntil?: string | null) {
  const library = env.BUNNY_STREAM_LIBRARY_ID?.trim();
  const key = env.BUNNY_STREAM_EMBED_KEY?.trim();
  if (!library || !/^\d+$/.test(library) || !key || !z.uuid().safeParse(id).success) return null;
  const limit = accessUntil ? Math.floor(Date.parse(accessUntil) / 1000) : Infinity;
  const expires = Math.min(Math.floor(now / 1000) + 15 * 60, limit);
  if (!Number.isFinite(expires) || expires <= Math.floor(now / 1000)) return null;
  const hash = createHash("sha256").update(key + id + expires).digest("hex");
  const url = new URL("https://player.mediadelivery.net/embed/" + library + "/" + id);
  url.search = new URLSearchParams({ token: hash, expires: String(expires), autoplay: "false" }).toString();
  return url.href;
}
