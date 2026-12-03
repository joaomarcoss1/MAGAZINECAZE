export function supportWhatsApp(phone: string, orderNumber?: string) {
  if (!/^55\d{10,11}$/.test(phone)) return null;
  const url = new URL("/" + phone, "https://wa.me");
  url.searchParams.set("text", orderNumber
    ? "Olá! Preciso de ajuda com o pedido " + orderNumber + "."
    : "Olá! Preciso de ajuda com uma compra na Magazine Cazé.");
  return url.href;
}
