import { expect, test } from "@playwright/test";

test("pixels desligados preservam o isolamento e não autorizam eventos", async ({ request, baseURL }) => {
  const bridge = await request.get("/integracoes/pixels");
  expect(bridge.status()).toBe(404);
  expect(bridge.headers()["cache-control"]).toBe("no-store");
  expect((await request.get("/")).headers()["x-frame-options"]).toBe("DENY");

  const event = { event: "view_item", items: [{ id: "ba229fec-1ae3-4e42-9200-ae1700a608ae", quantity: 1 }] };
  const local = await request.post("/api/metricas/pixels", { headers: { Origin: baseURL! }, data: event });
  expect(local.status()).toBe(204);
  const external = await request.post("/api/metricas/pixels", { headers: { Origin: "https://estranho.example" }, data: event });
  expect(external.status()).toBe(403);
});
