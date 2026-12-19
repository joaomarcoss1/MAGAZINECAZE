import { timingSafeEqual } from "node:crypto";

export function validCron(request: Request) {
  if (!process.env.CRON_SECRET) return false;
  const header = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${process.env.CRON_SECRET}`);
  return header.length === expected.length && timingSafeEqual(header, expected);
}
