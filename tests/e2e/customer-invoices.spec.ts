import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { PDFDocument } from "pdf-lib";
import { rehearsePrivateFileRestore } from "./restore-private-file";

test("nota fiscal restaurada com dois arquivos é liberada apenas ao titular", async ({ page, request }, testInfo) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const suffix = randomUUID();
  const emails = ["nota-cliente-", "nota-admin-"].map((prefix) => prefix + suffix + "@example.com");
  const password = "senha-nota-teste-123";
  const users = await Promise.all(emails.map((email) => db.auth.admin.createUser({ email, password, email_confirm: true })));
  expect(users.map((row) => row.error)).toEqual([null, null]);
  const [owner, admin] = users.map((row) => row.data.user!.id);
  const number = "NOTA-" + suffix;
  const cpf = "52998224725";
  let orderId: string | undefined;
  const login = async (email: string) => {
    expect((await page.request.post("/api/auth/session", { data: { mode: "entrar", email, password } })).status()).toBe(200);
  };
  try {
    expect((await db.from("profiles").update({ role: "admin" }).eq("id", admin)).error).toBeNull();
    const order = await db.from("orders").insert({
      user_id: owner, status: "paid", number, subtotal_cents: 1000, total_cents: 1000,
      payment_method: "pix", customer: { name: "Cliente de Teste", email: emails[0], cpf },
    }).select("id").single();
    expect(order.error).toBeNull();
    orderId = order.data!.id;
    const document = await PDFDocument.create();
    document.addPage();
    const pdf = await document.save();
    await login(emails[1]);
    await page.goto(`/admin/fiscal/${orderId}`);
    await page.getByLabel("Número fiscal").fill("123");
    await page.getByLabel("Arquivo PDF").setInputFiles({ name: "nota.pdf", mimeType: "application/pdf", buffer: Buffer.from(pdf) });
    await page.getByLabel("Arquivo XML").setInputFiles({ name: "nota.xml", mimeType: "application/xml",
      buffer: Buffer.from('<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe"><NFe><infNFe><dest><CPF>' + cpf + '</CPF></dest></infNFe></NFe></nfeProc>') });
    await page.getByLabel("Confirmei que os arquivos autorizados correspondem ao pedido.").check();
    await page.getByRole("button", { name: "Publicar nota fiscal" }).click();
    await expect(page.getByText("NFE 123 · Publicada")).toBeVisible();

    const invoice = await db.from("customer_invoices").select("id,pdf_path,xml_path").eq("order_id", orderId).single();
    expect(invoice.error).toBeNull();
    await rehearsePrivateFileRestore(db, "fiscal-files", invoice.data!.pdf_path, "application/pdf", testInfo);
    await rehearsePrivateFileRestore(db, "fiscal-files", invoice.data!.xml_path, "application/xml", testInfo);
    const path = "/api/conta/notas/" + invoice.data!.id;
    expect((await request.get(path + "/xml", { maxRedirects: 0 })).status()).toBe(401);
    expect((await page.request.get(path + "/xml", { maxRedirects: 0 })).status()).toBe(404);
    const queued = await db.from("order_notifications").select("event").eq("order_id", orderId).single();
    expect(queued.data?.event).toBe("fiscal_" + invoice.data!.id.replaceAll("-", ""));

    await login(emails[0]);
    await page.goto("/conta/notas");
    await expect(page.getByRole("link", { name: "Baixar PDF" })).toBeVisible();
    const downloaded = await page.request.get(path + "/pdf", { maxRedirects: 0 });
    expect(downloaded.status()).toBe(307);
    const content = await request.get(downloaded.headers().location);
    expect(await content.body()).toEqual(Buffer.from(pdf));
  } finally {
    if (orderId) {
      const assets = await db.from("customer_invoices").select("pdf_path,xml_path").eq("order_id", orderId);
      if (assets.data?.length) await db.storage.from("fiscal-files").remove(assets.data.flatMap(({ pdf_path, xml_path }) => [pdf_path, xml_path]));
    }
    await db.from("orders").delete().eq("number", number);
    await db.auth.admin.deleteUser(owner);
    await db.auth.admin.deleteUser(admin);
  }
});
