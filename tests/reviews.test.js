import assert from "node:assert/strict";
import { test } from "node:test";
import { createApp } from "../server/app.js";
import { createDatabase } from "../server/db.js";

const response = {
  name: "Посетитель", role: "student", rating: 4,
  comment: "Нашёл подходящую вакансию. Было бы удобно сохранять её в избранное.",
  improvements: "Добавить избранное", consent: true,
  task: "jobs", device: "mobile", task_success: "yes", clarity: 5,
};

test("reviews validate consent and publish the same response for a new visitor", async () => {
  const db = createDatabase(":memory:");
  const server = createApp(db).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const url = `http://127.0.0.1:${server.address().port}/api/reviews`;
  const post = async (body) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  try {
    assert.equal((await (await fetch(url)).json()).reviews.length, 0);
    for (const change of [{ consent: false }, { role: "__proto__" }, { rating: 6 }, { rating: "4" }, { comment: "Мало" }, { clarity: 8 }, { name: "x".repeat(61) }]) {
      assert.equal((await post({ ...response, ...change })).status, 400);
    }
    const created = await post({ ...response, is_demo: true, id: 999 });
    assert.equal(created.status, 201);
    const saved = (await created.json()).review;
    assert.equal(saved.comment, response.comment);
    assert.equal(saved.clarity, 5);
    assert.equal(saved.findability, null);
    assert.notEqual(saved.id, 999);
    assert.equal(saved.is_demo, undefined);
    const visitor = await (await fetch(url)).json();
    assert.equal(visitor.storage, "server");
    assert.equal(visitor.reviews[0].id, saved.id);
    assert.equal(visitor.reviews[0].password_hash, undefined);
    assert.equal(visitor.reviews.length, 1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  }
});

test("browser demo reports local storage and never inserts example reviews", async () => {
  const { createServer } = await import("vite");
  const vite = await createServer({ server: { middlewareMode: true }, appType: "custom" });
  const originalFetch = globalThis.fetch;
  const originalStorage = globalThis.localStorage;
  const values = new Map();
  globalThis.localStorage = { getItem: (key) => values.get(key) || null, setItem: (key, value) => values.set(key, value) };
  globalThis.fetch = async () => new Response(JSON.stringify({ code: "DATABASE_NOT_CONFIGURED" }), { status: 503 });
  try {
    const { api } = await vite.ssrLoadModule("/src/api.js");
    assert.deepEqual((await api.getReviews()).reviews, []);
    const saved = await api.createReview(response);
    assert.equal(saved.storage, "browser");
    const loaded = await api.getReviews();
    assert.equal(loaded.reviews.length, 1);
    assert.equal(loaded.reviews[0].id, saved.review.id);
    // При обрыве соединения не сообщаем, что сервер принял отзыв.
    globalThis.fetch = async () => { throw new TypeError("Network unavailable"); };
    await assert.rejects(api.createReview(response), /Не удалось отправить/);
    assert.equal((await api.getReviews()).reviews.length, 1);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalStorage;
    await vite.close();
  }
});
