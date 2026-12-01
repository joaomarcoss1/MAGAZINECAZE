import { z } from "zod";

const config = z.object({
  urlVersion: z.string().regex(/^v\d+\.\d+$/),
  phoneNumberId: z.string().regex(/^\d+$/),
  accessToken: z.string().min(1),
  pixTemplate: z.string().regex(/^[a-z0-9_]+$/),
  shipmentTemplate: z.string().regex(/^[a-z0-9_]+$/),
});

export function whatsappSettings() {
  return config.safeParse({
    urlVersion: process.env.WHATSAPP_GRAPH_VERSION,
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID,
    accessToken: process.env.WHATSAPP_ACCESS_TOKEN,
    pixTemplate: process.env.WHATSAPP_PIX_TEMPLATE,
    shipmentTemplate: process.env.WHATSAPP_SHIPMENT_TEMPLATE,
  });
}

export async function sendOrderWhatsApp(settings: z.infer<typeof config>, event: string, phone: string, values: string[]) {
  if (!/^\d{10,11}$/.test(phone)) throw new Error("Telefone inválido.");
  const template = event === "whatsapp_pix" ? settings.pixTemplate : settings.shipmentTemplate;
  const result = await fetch(`https://graph.facebook.com/${settings.urlVersion}/${settings.phoneNumberId}/messages`, {
    method: "POST", signal: AbortSignal.timeout(3000),
    headers: { Authorization: `Bearer ${settings.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp", to: `55${phone}`, type: "template",
      template: { name: template, language: { code: "pt_BR" },
        components: [{ type: "body", parameters: values.map((text) => ({ type: "text", text })) }] },
    }),
  });
  return result.ok;
}
