import type { pixelSettings } from "./pixels";

type Settings = NonNullable<ReturnType<typeof pixelSettings>>;

export function pixelFramePolicy(settings: Settings, nonce: string) {
  const meta = settings.meta ? ["https://connect.facebook.net", "https://www.facebook.com"] : [];
  const tiktok = settings.tiktok ? ["https://analytics.tiktok.com", "https://anlytics-ipv6.tiktokw.us"] : [];
  const vendors = [...meta, ...tiktok].join(" ");
  return [
    "default-src 'none'",
    ["script-src", "'nonce-" + nonce + "'", vendors].join(" "),
    "connect-src " + vendors,
    "img-src " + vendors,
    "frame-ancestors " + settings.shop,
    "base-uri 'none'",
    "form-action 'none'",
    "object-src 'none'",
  ].join("; ");
}

export function pixelFrameScript(settings: Settings) {
  const config = JSON.stringify({ shop: settings.shop, meta: settings.meta, tiktok: settings.tiktok }).replace(/</g, "\\u003c");
  return `(() => {
    const settings = ${config};
    const names = { view_item: "ViewContent", add_to_cart: "AddToCart", begin_checkout: "InitiateCheckout", purchase: "Purchase" };
    const load = (url) => {
      const tag = document.createElement("script");
      tag.src = url;
      tag.async = true;
      document.head.append(tag);
    };
    function meta() {
      const queue = function (...args) {
        if (queue.callMethod) queue.callMethod(...args);
        else queue.queue.push(args);
      };
      queue.queue = [];
      queue.push = queue;
      queue.loaded = true;
      queue.version = "2.0";
      window.fbq = window._fbq = queue;
      queue("set", "autoConfig", false, settings.meta);
      queue("init", settings.meta);
      load("https://connect.facebook.net/en_US/fbevents.js");
    }
    function tiktok() {
      const queue = [];
      const defer = (target, method) => target[method] = (...args) => target.push([method, ...args]);
      queue.methods = ["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"];
      queue.setAndDefer = defer;
      for (const method of queue.methods) defer(queue, method);
      const endpoint = "https://analytics.tiktok.com/i18n/pixel/events.js";
      queue._i = { [settings.tiktok]: Object.assign([], { _u: endpoint }) };
      queue._t = { [settings.tiktok]: Date.now() };
      queue._o = { [settings.tiktok]: {} };
      queue.instance = (id) => {
        const instance = queue._i[id] || [];
        for (const method of queue.methods) defer(instance, method);
        return instance;
      };
      window.TiktokAnalyticsObject = "ttq";
      window.ttq = queue;
      load(endpoint + "?sdkid=" + encodeURIComponent(settings.tiktok) + "&lib=ttq");
    }
    window.addEventListener("message", ({ source, origin, data }) => {
      if (source !== parent || origin !== settings.shop || !data || !Object.hasOwn(names, data.event)
        || !Array.isArray(data.items) || data.items.length < 1 || data.items.length > 30
        || !Number.isFinite(data.value) || data.value < 0) return;
      if (!data.items.every((item) => item && typeof item.item_id === "string" && /^[0-9a-f-]{36}$/i.test(item.item_id)
        && Number.isInteger(item.quantity) && item.quantity > 0 && Number.isFinite(item.price) && item.price >= 0)) return;
      const purchase = data.event === "purchase";
      if (purchase && ((data.provider !== "meta" && data.provider !== "tiktok")
        || typeof data.event_id !== "string" || !/^[0-9a-f-]{36}$/i.test(data.event_id))) return;
      const event = names[data.event];
      const common = { currency: "BRL", value: data.value, content_type: "product" };
      if (settings.meta && (!purchase || data.provider === "meta")) {
        if (!window.fbq) meta();
        const params = {
          ...common, content_ids: data.items.map((item) => item.item_id),
          contents: data.items.map((item) => ({ id: item.item_id, quantity: item.quantity, item_price: item.price })),
        };
        if (purchase) window.fbq("trackSingle", settings.meta, event, params, { eventID: data.event_id });
        else window.fbq("trackSingle", settings.meta, event, params);
      }
      if (settings.tiktok && (!purchase || data.provider === "tiktok")) {
        if (!window.ttq) tiktok();
        const params = {
          ...common, contents: data.items.map((item) => ({ content_id: item.item_id, quantity: item.quantity, price: item.price })),
        };
        if (purchase) window.ttq.track(event, params, { event_id: data.event_id });
        else window.ttq.track(event, params);
      }
    });
  })();`;
}
