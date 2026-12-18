import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createApp } from "../server/app.js";
import { createDatabase } from "../server/db.js";
import { seedDemoContent } from "../server/seed-demo-content.js";
import { schemaSql } from "../server/schema.js";
import { filterReviews, reviewStatistics } from "../shared/reviews.js";

const input = { name: "Автор", role: "student", rating: 4, comment: "Нашёл вакансию и попробовал отправить отклик.", consent: true };
async function withApi(run) {
  const db = createDatabase(":memory:");
  const server = createApp(db).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const send = async (path, method = "GET", body, token, deleteToken) => {
    const response = await fetch(base + path, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(deleteToken ? { "X-Review-Delete-Token": deleteToken } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: response.status, ...(response.status === 204 ? {} : await response.json()) };
  };
  try { await run(send, db); }
  finally { await new Promise((resolve) => server.close(resolve)); db.close(); }
}

test("only the signed-in author can delete an account review, including after a new login", async () => withApi(async (send) => {
  const credentials = { role: "student", name: "Автор", email: "owner@example.test", password: "secret123", city: "Алматы" };
  const owner = await send("/auth/register", "POST", credentials);
  const other = await send("/auth/login", "POST", { email: "employer@helpmate.kz", password: "employer123" });
  const created = await send("/reviews", "POST", { ...input, user_id: other.user.id, is_demo: 1 }, owner.token);
  assert.equal(created.status, 201);
  assert.equal(created.delete_token, undefined);
  const id = created.review.id;
  assert.equal(created.review.can_delete, true);
  assert.equal((await send("/reviews")).reviews[0].can_delete, false);
  assert.equal((await send("/reviews", "GET", null, other.token)).reviews[0].can_delete, false);
  assert.equal((await send(`/reviews/${id}`, "DELETE", null, other.token)).status, 403);
  assert.equal((await send(`/reviews/${id}`, "DELETE")).status, 403);
  const secondBrowser = await send("/auth/login", "POST", credentials);
  assert.equal((await send("/reviews", "GET", null, secondBrowser.token)).reviews[0].can_delete, true);
  assert.equal((await send(`/reviews/${id}`, "DELETE", null, secondBrowser.token)).status, 204);
  assert.equal((await send("/reviews")).reviews.length, 0);
}));

test("guest deletion needs the original private receipt and never leaks it through the list", async () => withApi(async (send) => {
  const created = await send("/reviews", "POST", input);
  assert.match(created.delete_token, /^[A-Za-z0-9_-]{43}$/);
  const id = created.review.id;
  const listed = (await send("/reviews")).reviews[0];
  assert.equal(listed.guest_delete_hash, undefined);
  assert.equal(listed.delete_token, undefined);
  assert.equal(listed.user_id, undefined);
  assert.equal((await send(`/reviews/${id}`, "DELETE", null, null, "guessed-token")).status, 403);
  assert.equal((await send(`/reviews/${id}`, "DELETE", null, null, created.delete_token)).status, 204);
  assert.equal((await send(`/reviews/${id}`, "DELETE", null, null, created.delete_token)).status, 404);
}));

test("demo seeding is repeatable, preserves real reviews and excludes examples from statistics", async () => withApi(async (send, db) => {
  await send("/reviews", "POST", input);
  await seedDemoContent(db);
  await seedDemoContent(db);
  const reviews = (await send("/reviews")).reviews;
  assert.equal(reviews.length, 4);
  assert.equal(reviewStatistics(reviews).count, 1);
  assert.equal(reviewStatistics(reviews).average, "4.0");
  assert.equal((await send("/jobs")).jobs.filter((job) => job.is_demo).length, 5);
  assert.equal((await send(`/reviews/${reviews.find((review) => review.is_demo).id}`, "DELETE")).status, 403);
  assert.equal(filterReviews(reviews, { rating: "3", role: "student" }).length, 1);
  assert.equal(filterReviews(reviews, { role: "employer" }).length, 1);
  assert.equal(filterReviews(reviews, { rating: "5" }).length, 0);
  assert.equal(filterReviews(reviews, { mine: true }).length, 0);
  assert.equal(filterReviews(reviews, { mine: true }, { [reviews.at(-1).id]: "receipt" }).length, 1);
  assert.equal(filterReviews(reviews, { sort: "oldest" })[0].id, reviews.at(-1).id);
}));

test("upgrading an existing database keeps its anonymous review without inventing an owner", () => {
  const folder = mkdtempSync(join(tmpdir(), "helpmate-review-upgrade-"));
  const file = join(folder, "old.db");
  const old = new DatabaseSync(file);
  const oldSchema = schemaSql.split("\n").filter((line) => !/guest_delete_hash|is_demo|seed_key|user_id INTEGER REFERENCES/.test(line)).join("\n");
  old.exec(oldSchema);
  old.prepare("INSERT INTO reviews (name, role, rating, comment) VALUES (?, ?, ?, ?)").run("Старый автор", "student", 4, "Старый отзыв без данных о владельце.");
  old.close();
  const upgraded = createDatabase(file);
  try {
    const row = upgraded.prepare("SELECT * FROM reviews").get();
    assert.equal(row.name, "Старый автор");
    assert.equal(row.user_id, null);
    assert.equal(row.guest_delete_hash, null);
    assert.equal(row.is_demo, 0);
  } finally { upgraded.close(); rmSync(folder, { recursive: true }); }
});
