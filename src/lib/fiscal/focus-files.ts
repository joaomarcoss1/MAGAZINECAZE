import "server-only";
import { SaxesParser } from "saxes";
import { z } from "zod";

const origin = "https://api.focusnfe.com.br";
const maxFiles = 2_500_000;
const authorizedNfe = z.object({
  status: z.literal("autorizado"),
  cnpj_emitente: z.string(),
  ref: z.string(),
  numero: z.union([z.string(), z.number()]).pipe(z.coerce.string<string | number>().regex(/^\d{1,9}$/)),
  chave_nfe: z.string().regex(/^(?:NFe)?[A-Z0-9]{44}$/),
  caminho_xml_nota_fiscal: z.string(),
  caminho_danfe: z.string(),
});

async function bytes(response: Response, limit: number) {
  if (!response.ok || Number(response.headers.get("Content-Length")) > limit) return null;
  const reader = response.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return size ? Buffer.concat(chunks, size) : null;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
}

function artifactUrl(path: string, account: string, fileName: string) {
  if (!path.startsWith("/arquivos/" + account + "/") || !path.endsWith("/" + fileName) ||
    !/^\/[a-zA-Z0-9/_-]+\.[a-z]+$/.test(path)) return null;
  return origin + path;
}

export function nfeMatchesAuthorization(xml: Uint8Array, key: string, account: string, number: string) {
  const parser = new SaxesParser({ xmlns: true });
  const stack: string[] = [];
  const fields = new Map<string, string>();
  const expected = {
    "nfeproc/nfe/infnfe/ide/tpamb": "1",
    "nfeproc/nfe/infnfe/ide/nnf": number,
    "nfeproc/nfe/infnfe/emit/cnpj": account,
    "nfeproc/protnfe/infprot/tpamb": "1",
    "nfeproc/protnfe/infprot/chnfe": key,
  };
  const status = "nfeproc/protnfe/infprot/cstat";
  parser.on("doctype", () => { throw new Error("DOCTYPE não permitido."); });
  parser.on("opentag", ({ local }) => {
    stack.push(local.toLowerCase());
    const path = stack.join("/");
    if (Object.hasOwn(expected, path) || path === status) {
      if (fields.has(path)) throw new Error("Campo fiscal duplicado.");
      fields.set(path, "");
    }
  });
  parser.on("text", (value) => {
    const path = stack.join("/");
    if (fields.has(path)) fields.set(path, fields.get(path) + value);
  });
  parser.on("closetag", () => { stack.pop(); });
  try {
    parser.write(new TextDecoder("utf-8", { fatal: true }).decode(xml)).close();
    return Object.entries(expected).every(([path, value]) => fields.get(path)?.trim() === value)
      && ["100", "150"].includes(fields.get(status)?.trim() ?? "");
  } catch {
    return false;
  }
}

export async function downloadAuthorizedNfe(token: string, account: string, documentId: string) {
  const reference = z.uuid().parse(documentId).replaceAll("-", "");
  const get = (url: string) => fetch(url, {
    headers: { Authorization: "Basic " + Buffer.from(token + ":").toString("base64") },
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
  });
  const raw = await bytes(await get(origin + "/v2/nfe/" + reference), 128_000);
  const document = raw && authorizedNfe.safeParse(JSON.parse(raw.toString("utf8")));
  if (!document?.success || document.data.ref !== reference || document.data.cnpj_emitente !== account) return null;
  const { numero: number, caminho_danfe: pdfPath, caminho_xml_nota_fiscal: xmlPath } = document.data;
  const key = document.data.chave_nfe.replace(/^NFe/, "");
  const pdfUrl = artifactUrl(pdfPath, account, key + ".pdf");
  const xmlUrl = artifactUrl(xmlPath, account, key + "-nfe.xml");
  if (!pdfUrl || !xmlUrl) return null;
  const [pdf, xml] = await Promise.all([get(pdfUrl).then((response) => bytes(response, maxFiles)), get(xmlUrl).then((response) => bytes(response, maxFiles))]);
  return pdf && xml && pdf.length + xml.length <= maxFiles && nfeMatchesAuthorization(xml, key, account, number)
    ? { number, pdf, xml } : null;
}
