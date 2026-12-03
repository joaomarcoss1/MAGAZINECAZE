import { SaxesParser } from "saxes";

const recipientFields = new Set(["dest", "toma", "tomador", "tomadorservico", "identificacaotomador"]);

export function fiscalXmlMatchesBuyer(bytes: Uint8Array, buyerCpf: string) {
  const expected = buyerCpf.replace(/\D/g, "");
  if (expected.length !== 11) return false;
  const stack: string[] = [];
  const recipients = new Set<string>();
  let cpf: string | null = null;
  const parser = new SaxesParser({ xmlns: true });
  parser.on("doctype", () => { throw new Error("DOCTYPE não permitido."); });
  parser.on("opentag", ({ local }) => {
    const node = local.toLowerCase();
    if (node === "cpf" && stack.some((ancestor) => recipientFields.has(ancestor))) cpf = "";
    stack.push(node);
  });
  parser.on("text", (value) => { if (cpf !== null) cpf += value; });
  parser.on("closetag", ({ local }) => {
    if (local.toLowerCase() === "cpf" && cpf !== null) {
      recipients.add(cpf.replace(/\D/g, ""));
      cpf = null;
    }
    stack.pop();
  });
  try {
    parser.write(new TextDecoder("utf-8", { fatal: true }).decode(bytes)).close();
    return recipients.size === 1 && recipients.has(expected);
  } catch {
    return false;
  }
}
