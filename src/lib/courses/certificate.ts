import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { supportedText } from "@/lib/digital/pdf-watermark";

export type CourseCertificate = {
  id: string; student_name: string; course_title: string; issuer: string; workload_hours: number; issued_at: string;
};

export async function certificatePdf(certificate: CourseCertificate) {
  const pdf = await PDFDocument.create();
  pdf.setTitle("Certificado de conclusão");
  pdf.setAuthor(certificate.issuer);
  const page = pdf.addPage([842, 595]);
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.08, 0.19, 0.29);
  const light = rgb(0.96, 0.95, 0.91);
  const brand = rgb(0.07, 0.28, 0.44);
  page.drawRectangle({ x: 0, y: 0, width: 842, height: 595, color: light });
  page.drawRectangle({ x: 26, y: 26, width: 790, height: 543, borderColor: brand, borderWidth: 2 });
  page.drawRectangle({ x: 91, y: 473, width: 660, height: 2, color: brand });
  const center = (value: string, y: number, max: number, font = normal) => {
    const safe = supportedText(font, value);
    const natural = font.widthOfTextAtSize(safe, 1);
    const size = Math.min(max, 660 / Math.max(1, natural));
    page.drawText(safe, { x: (842 - natural * size) / 2, y, size, font, color: ink });
  };
  const date = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "America/Sao_Paulo" }).format(new Date(certificate.issued_at));
  center(certificate.issuer, 503, 21, bold);
  center("Certificado de conclusão", 408, 42, bold);
  center("Certificamos que", 346, 17);
  center(certificate.student_name, 301, 32, bold);
  center("concluiu o curso", 253, 17);
  center(certificate.course_title, 213, 26, bold);
  center("Carga horária de " + certificate.workload_hours + " horas", 162, 17);
  center("Emitido em " + date, 116, 14);
  center("Código do certificado " + certificate.id, 72, 11);
  return new Uint8Array(await pdf.save());
}
