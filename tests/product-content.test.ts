import assert from "node:assert/strict";
import { test } from "node:test";
import { presentationVideoId, productFaq } from "../src/lib/catalog/product-content";

test("apresentação aceita apenas IDs e links HTTPS do YouTube", () => {
  const id = "7cjVj1ZyzyE";
  assert.equal(presentationVideoId(id), id);
  assert.equal(presentationVideoId("https://youtu.be/" + id + "?si=ignorar"), id);
  assert.equal(presentationVideoId("https://www.youtube.com/watch?v=" + id), id);
  assert.equal(presentationVideoId("https://www.youtube.com.evil.test/watch?v=" + id), null);
  assert.equal(presentationVideoId("https://youtu.be/" + id + "/outro"), null);
  assert.equal(presentationVideoId("http://youtu.be/" + id), null);
});

test("FAQ aceita até 12 entradas únicas com pergunta e resposta", () => {
  const result = productFaq("Prazo? | Dois dias.\n\nInclui nota? | Sim.");
  assert.deepEqual(result.data, [{ question: "Prazo?", answer: "Dois dias." }, { question: "Inclui nota?", answer: "Sim." }]);
  assert.equal(productFaq("Somente pergunta?").success, false);
  assert.equal(productFaq("Prazo? | Dois dias.\nprazo? | Três dias.").success, false);
});
