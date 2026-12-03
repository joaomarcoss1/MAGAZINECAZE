import { createHash } from "node:crypto";
import { z } from "zod";
import { limitRequest } from "@/lib/security/limits";
import { createAdminClient } from "@/lib/supabase/server";

const activation = z.object({ productId: z.uuid(), deviceId: z.uuid({ version: "v4" }) });
const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: Request) {
  const limited = await limitRequest(request, "license");
  if (limited) return limited;
  const key = /^Bearer (MCZ-[0-9a-f]{64})$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!key) return Response.json({ active: false }, { status: 401, headers });
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json({ active: false }, { status: 415, headers });
  }
  const parsed = activation.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ active: false }, { status: 422, headers });

  const canonicalKey = "MCZ-" + key.slice(4).toLowerCase();
  const deviceHash = createHash("sha256").update(canonicalKey).update(parsed.data.deviceId.toLowerCase()).digest("hex");
  const db = createAdminClient();
  if (!db) return Response.json({ active: false }, { status: 503, headers });
  const { data, error } = await db.rpc("activate_software_license", {
    p_key: canonicalKey, p_product: parsed.data.productId, p_device_hash: deviceHash,
  });
  if (error) return Response.json({ active: false }, { status: 503, headers });
  if (data === "limit") return Response.json({ active: false, error: "device_limit" }, { status: 409, headers });
  if (data !== "active") return Response.json({ active: false }, { status: 403, headers });
  return Response.json({ active: true }, { headers });
}
