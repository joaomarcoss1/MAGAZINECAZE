import { z } from "zod";

const connection = z.object({
  urlVersion: z.string().regex(/^v\d+\.\d+$/),
  phoneNumberId: z.string().regex(/^\d+$/),
  accessToken: z.string().min(1),
});
const template = z.string().regex(/^[a-z0-9_]+$/);
const orderConfig = connection.extend({ pixTemplate: template, shipmentTemplate: template });
const cartConfig = connection.extend({ cartTemplate: template });

function credentials() {
  return {
    urlVersion: process.env.WHATSAPP_GRAPH_VERSION,
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID,
    accessToken: process.env.WHATSAPP_ACCESS_TOKEN,
  };
}

export function whatsappSettings() {
  return orderConfig.safeParse({
    ...credentials(),
    pixTemplate: process.env.WHATSAPP_PIX_TEMPLATE,
    shipmentTemplate: process.env.WHATSAPP_SHIPMENT_TEMPLATE,
  });
}

export function cartWhatsAppSettings() {
  return cartConfig.safeParse({ ...credentials(), cartTemplate: process.env.WHATSAPP_CART_TEMPLATE });
}

export function sendOrderWhatsApp(settings: z.infer<typeof orderConfig>, event: string, phone: string, values: string[]) {
  const name = event === "whatsapp_pix" ? settings.pixTemplate : settings.shipmentTemplate;
  return sendTemplate(settings, name, phone, values);
}

export function sendCartWhatsApp(settings: z.infer<typeof cartConfig>, phone: string, values: string[]) {
  return sendTemplate(settings, settings.cartTemplate, phone, values);
}

async function sendTemplate(settings: z.infer<typeof connection>, name: string, phone: string, values: string[]) {
  if (!/^\d{10,11}$/.test(phone)) throw new Error("Telefone inválido.");
  const url = "https://graph.facebook.com/" + settings.urlVersion + "/" + settings.phoneNumberId + "/messages";
  const result = await fetch(url, {
    method: "POST", signal: AbortSignal.timeout(3000),
    headers: { Authorization: "Bearer " + settings.accessToken, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp", to: "55" + phone, type: "template",
      template: { name, language: { code: "pt_BR" },
        components: [{ type: "body", parameters: values.map((text) => ({ type: "text", text })) }] },
    }),
  });
  return result.ok;
}
