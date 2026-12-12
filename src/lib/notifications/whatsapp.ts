import { z } from "zod";

const connection = z.object({
  WHATSAPP_GRAPH_VERSION: z.string().regex(/^v\d+\.\d+$/),
  WHATSAPP_PHONE_NUMBER_ID: z.string().regex(/^\d+$/),
  WHATSAPP_ACCESS_TOKEN: z.string().trim().min(1),
});
const template = z.string().regex(/^[a-z0-9_]+$/);
const orderConfig = connection.extend({ WHATSAPP_PIX_TEMPLATE: template, WHATSAPP_SHIPMENT_TEMPLATE: template });
const cartConfig = connection.extend({ WHATSAPP_CART_TEMPLATE: template });

export function whatsappSettings(env = process.env) {
  return orderConfig.safeParse(env);
}

export function cartWhatsAppSettings(env = process.env) {
  return cartConfig.safeParse(env);
}

export function sendOrderWhatsApp(settings: z.infer<typeof orderConfig>, event: string, phone: string, values: string[]) {
  const name = event === "whatsapp_pix" ? settings.WHATSAPP_PIX_TEMPLATE : settings.WHATSAPP_SHIPMENT_TEMPLATE;
  return sendTemplate(settings, name, phone, values);
}

export function sendCartWhatsApp(settings: z.infer<typeof cartConfig>, phone: string, values: string[]) {
  return sendTemplate(settings, settings.WHATSAPP_CART_TEMPLATE, phone, values);
}

async function sendTemplate(settings: z.infer<typeof connection>, name: string, phone: string, values: string[]) {
  if (!/^\d{10,11}$/.test(phone)) throw new Error("Telefone inválido.");
  const url = "https://graph.facebook.com/" + settings.WHATSAPP_GRAPH_VERSION + "/" + settings.WHATSAPP_PHONE_NUMBER_ID + "/messages";
  const result = await fetch(url, {
    method: "POST", signal: AbortSignal.timeout(3000),
    headers: { Authorization: "Bearer " + settings.WHATSAPP_ACCESS_TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp", to: "55" + phone, type: "template",
      template: { name, language: { code: "pt_BR" },
        components: [{ type: "body", parameters: values.map((text) => ({ type: "text", text })) }] },
    }),
  });
  return result.ok;
}
