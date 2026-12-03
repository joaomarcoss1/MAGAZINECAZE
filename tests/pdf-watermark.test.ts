import assert from "node:assert/strict";
import { test } from "node:test";
import { PDFArray, PDFDocument, PDFRawStream, decodePDFRawStream } from "pdf-lib";
import { maskedWatermarkCpf, watermarkPdf } from "../src/lib/digital/pdf-watermark";

test("marca todas as páginas com nome e e-mail e mascara o CPF", async () => {
  const original = await PDFDocument.create();
  original.addPage();
  original.addPage([320, 420]);
  const content = await watermarkPdf(await original.save(), {
    name: "Maria José de Teste", email: "maria@example.com", cpf: "529.982.247-25",
  });
  const reopened = await PDFDocument.load(content);
  const asciiHex = (value: string) => Buffer.from(value, "latin1").toString("hex").toUpperCase();
  for (const page of reopened.getPages()) {
    const streams = page.node.Contents();
    assert.ok(streams instanceof PDFArray);
    const commands = streams.asArray().map((entry) => {
      const stream = reopened.context.lookup(entry);
      assert.ok(stream instanceof PDFRawStream);
      return Buffer.from(decodePDFRawStream(stream).decode()).toString("utf8");
    }).join("\n").toUpperCase();
    assert.ok(commands.includes(asciiHex("Maria José de Teste · CPF ***.***.247-**")));
    assert.ok(commands.includes(asciiHex("maria@example.com")));
    assert.ok(!commands.includes(asciiHex("52998224725")));
  }
  assert.equal(maskedWatermarkCpf(""), "***.***.***-**");
});
