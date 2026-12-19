import { z } from "zod";

const youtubeId = /^[A-Za-z0-9_-]{11}$/;

export function presentationVideoId(value: string) {
  if (youtubeId.test(value)) return value;
  if (!URL.canParse(value)) return null;
  const link = new URL(value);
  if (link.protocol !== "https:" || link.username || link.password || link.port) return null;
  const pieces = link.pathname.split("/").filter(Boolean);
  let id: string | null = null;
  if (link.hostname === "youtu.be" && pieces.length === 1) id = pieces[0];
  if (["www.youtube.com", "youtube.com", "m.youtube.com"].includes(link.hostname)) {
    if (link.pathname === "/watch") id = link.searchParams.get("v");
    if (pieces.length === 2 && ["shorts", "embed"].includes(pieces[0])) id = pieces[1];
  }
  return id && youtubeId.test(id) ? id : null;
}

const faq = z.array(z.object({ question: z.string().min(3).max(180), answer: z.string().min(3).max(1000) }))
  .max(12).refine((entries) => new Set(entries.map(({ question }) => question.toLowerCase())).size === entries.length);

export function productFaq(text: string) {
  return faq.safeParse(text.split("\n").map((line) => line.trim()).filter(Boolean).map((line) => {
    const separator = line.indexOf("|");
    return separator < 0 ? null : { question: line.slice(0, separator).trim(), answer: line.slice(separator + 1).trim() };
  }));
}
