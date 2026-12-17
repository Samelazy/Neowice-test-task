import { isValidFormText } from "./shared.mjs";
import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "./app.mjs";

const server = createApp();
let url;

before(async () => {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  url = `http://127.0.0.1:${server.address().port}/api/triage`;
});
after(() => server.close());

async function post(body, expectedCode) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
  assert.equal(response.status, expectedCode);
  return response.json();
}

for (const [text, topic] of [
  ["Когда доставка?", "delivery"],
  ["Какая стоимость заказа?", "pricing"],
  ["Какой у вас график?", "other"],
]) {
  test(text, async () => {
    const result = await post(JSON.stringify({ text }), 200);
    assert.equal(result.status, "ready");
    assert.equal(result.topic, topic);
    assert.equal(typeof result.draft, "string");
    assert.ok(result.draft.trim());
  });
}

const invalidBodies = ["", "{", "null", "{}", ...["", "  \t", null, 42, false, [], {}]
  .map(text => JSON.stringify({ text }))];

for (const body of invalidBodies) {
  test(`Неверный ввод — ${body || "пустое тело"}`, async () => {
    assert.deepEqual(await post(body, 400), { status: "invalid_input" });
  });
}

for (const text of ["[error]", "[bad-json]", "[bad-topic]", "[empty-draft]", "[timeout]"]) {
  test(`Ручной разбор при ${text}`, async () => {
    const start = performance.now();
    const result = await post(JSON.stringify({ text }), 200);
    assert.deepEqual(result, { status: "manual_review", topic: null, draft: null });
    if (text === "[timeout]") {
      // Оставляем запас для HTTP, но не ждём все 1200 мс имитатора.
      assert.ok(performance.now() - start < 1000);
    }
  });
}

test("Форма требует хотя бы одну букву независимо от пробелов и знаков", () => {
  for (const value of ["", "   ", "?!", "1234", "🙂🙂🙂🙂"]) {
    assert.equal(isValidFormText(value), false, value);
  }
  for (const value of ["Я", "a", "Да!!", " 1б ", "Help", "[timeout]"]) {
    assert.equal(isValidFormText(value), true, value);
  }
});

test("API принимает даже одну букву", async () => {
  const result = await post(JSON.stringify({ text: "Я" }), 200);
  assert.equal(result.status, "ready");
});

test("Сервер отдаёт страницу, стили и модули с корректным типом", async () => {
  for (const [path, type] of [
    ["/", "text/html"],
    ["/styles.css", "text/css"],
    ["/client.mjs", "text/javascript"],
    ["/shared.mjs", "text/javascript"],
  ]) {
    const response = await fetch(new URL(path, url));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type").split(";")[0], type);
    assert.ok((await response.text()).length > 0);
  }
});
