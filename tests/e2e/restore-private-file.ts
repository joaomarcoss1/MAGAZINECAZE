import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import type { SupabaseClient } from "@supabase/supabase-js";
import { expect, type TestInfo } from "@playwright/test";

export async function rehearsePrivateFileRestore(
  db: SupabaseClient, bucketName: "digital" | "fiscal-files", path: string, contentType: string, testInfo: TestInfo,
) {
  const bucket = db.storage.from(bucketName);
  const original = await bucket.download(path);
  expect(original.error).toBeNull();
  const bytes = Buffer.from(await original.data!.arrayBuffer());
  const digest = createHash("sha256").update(bytes).digest("hex");
  await mkdir(testInfo.outputDir, { recursive: true });
  const backup = testInfo.outputPath(`${bucketName}-${path.split("/").at(-1)}`);
  await writeFile(backup, bytes);

  expect((await bucket.remove([path])).error).toBeNull();
  expect((await bucket.download(path)).data).toBeNull();
  expect((await bucket.upload(path, await readFile(backup), { contentType })).error).toBeNull();

  const restored = await bucket.download(path);
  expect(restored.error).toBeNull();
  expect(restored.data!.size).toBe(bytes.length);
  expect(createHash("sha256").update(Buffer.from(await restored.data!.arrayBuffer())).digest("hex")).toBe(digest);
  const config = await db.storage.getBucket(bucketName);
  expect(config.error).toBeNull();
  expect(config.data?.public).toBe(false);
}
