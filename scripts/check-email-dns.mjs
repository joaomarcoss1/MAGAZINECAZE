import { Resolver } from "node:dns/promises";
import { pathToFileURL, domainToASCII } from "node:url";

function domain(input) {
  const value = (input ?? "").trim().replace(/\.$/, "");
  if (/[:/@%?#\\\s]/.test(value)) throw new Error("Informe os domínios DNS sem URL nem endereço de e-mail.");
  const name = domainToASCII(value).toLowerCase();
  if (name.length > 253 || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(name)) {
    throw new Error("Informe os domínios DNS sem URL nem endereço de e-mail.");
  }
  return name;
}

export async function checkEmailDns(sender, spfHost, selector, dmarcHost = sender, resolver = new Resolver({ timeout: 2500, tries: 2 })) {
  const senderName = domain(sender);
  const spfName = domain(spfHost);
  const dmarcName = domain(dmarcHost);
  if (senderName !== dmarcName && !senderName.endsWith("." + dmarcName)) {
    throw new Error("Informe o domínio remetente ou o domínio pai aplicável para DMARC.");
  }
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(selector ?? "")) {
    throw new Error("Informe o seletor DKIM mostrado pelo provedor de e-mail.");
  }

  const checks = [
    { label: "SPF", name: spfName, select: (record) => /^v=spf1(?:\s|$)/i.test(record),
      valid: (record) => /^v=spf1\s+\S/i.test(record) },
    { label: "DKIM", name: selector.toLowerCase() + "._domainkey." + senderName,
      select: (record) => /(?:^|;)\s*p\s*=/i.test(record),
      valid: (record) => /(?:^|;)\s*p\s*=\s*[a-z0-9+/]+={0,2}\s*(?:;|$)/i.test(record) },
    { label: "DMARC", name: "_dmarc." + dmarcName, select: (record) => /^v=DMARC1\s*(?:;|$)/i.test(record),
      valid: (record) => /;\s*p\s*=\s*(?:none|quarantine|reject)\s*(?:;|$)/i.test(record) },
  ];
  if (checks.some(({ name }) => name.length > 253)) throw new Error("Nome DNS longo demais.");

  return Promise.all(checks.map(async ({ label, name, select, valid }) => {
    try {
      const records = (await resolver.resolveTxt(name)).map((chunks) => chunks.join("").trim()).filter(select);
      if (!records.length) return { label, name, ok: false, detail: "Registro ausente." };
      if (records.length > 1) return { label, name, ok: false, detail: "Mais de um registro encontrado." };
      if (!valid(records[0])) return { label, name, ok: false, detail: "Confira o formato ou a chave no provedor." };
      return { label, name, ok: true, detail: "Registro encontrado." };
    } catch (error) {
      const missing = error?.code === "ENOTFOUND" || error?.code === "ENODATA";
      return { label, name, ok: false, detail: missing ? "Registro ausente." : "Consulta DNS indisponível. Tente novamente." };
    }
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  try {
    if (args.length < 3 || args.length > 4) {
      throw new Error("Uso: npm run check:email-dns -- dominio-remetente host-spf seletor-dkim [dominio-dmarc]");
    }
    const checks = await checkEmailDns(...args);
    for (const { label, name, ok, detail } of checks) {
      console.log((ok ? "OK" : "PENDENTE") + " · " + label + " · " + name + " · " + detail);
    }
    process.exitCode = checks.every(({ ok }) => ok) ? 0 : 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
