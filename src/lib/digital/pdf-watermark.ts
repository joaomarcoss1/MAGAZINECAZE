import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";

export type WatermarkBuyer = { name: string; email: string; cpf: string };

export function maskedWatermarkCpf(cpf: string) {
  const digits = cpf.replace(/\D/g, "");
  return digits.length === 11 ? "***.***." + digits.slice(6, 9) + "-**" : "***.***.***-**";
}

export function supportedText(font: PDFFont, text: string) {
  return Array.from(text.normalize("NFC").replace(/[\p{C}\s]+/gu, " "), (letter) => {
    try { font.encodeText(letter); return letter; }
    catch { return "?"; }
  }).join("");
}

export async function watermarkPdf(source: Uint8Array, buyer: WatermarkBuyer) {
  const document = await PDFDocument.load(source, { updateMetadata: false });
  const font = await document.embedFont(StandardFonts.Helvetica);
  const name = supportedText(font, buyer.name).slice(0, 120);
  const email = supportedText(font, buyer.email).slice(0, 254);
  const lines = [name + " · CPF " + maskedWatermarkCpf(buyer.cpf), email];
  const lineWidth = Math.max(1, ...lines.map((line) => font.widthOfTextAtSize(line, 1)));

  for (const page of document.getPages()) {
    const crop = page.getCropBox();
    const size = Math.min(13, crop.width * 0.84 / lineWidth, crop.height / 6);
    lines.forEach((line, index) => {
      const width = font.widthOfTextAtSize(line, size);
      page.drawText(line, {
        x: crop.x + (crop.width - width) / 2,
        y: crop.y + crop.height * 0.45 - index * size * 1.35,
        size, font, opacity: 0.27, color: rgb(0.23, 0.29, 0.34),
      });
    });
  }
  return document.save();
}
