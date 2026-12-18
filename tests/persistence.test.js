import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server/app.js";
import { createDatabase } from "../server/db.js";

test("accounts, applications, messages and reviews survive a server restart and a new login", async () => {
  const folder = mkdtempSync(join(tmpdir(), "helpmate-persistence-"));
  const file = join(folder, "test.db");
  let db, server, url;
  const start = async () => {
    db = createDatabase(file);
    server = createApp(db).listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    url = `http://127.0.0.1:${server.address().port}/api`;
  };
  const stop = async () => { await new Promise((resolve) => server.close(resolve)); db.close(); };
  const send = async (path, method = "GET", body, token) => {
    const response = await fetch(url + path, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: response.status, ...(response.status === 204 ? {} : await response.json()) };
  };
  await start();
  try {
    const employer = await send("/auth/register", "POST", { role: "employer", name: "Работодатель", email: "restart-employer@example.test", password: "secret123", city: "Алматы" });
    const student = await send("/auth/register", "POST", { role: "student", name: "Студент", email: "restart-student@example.test", password: "secret123", city: "Алматы" });
    const outsider = await send("/auth/register", "POST", { role: "student", name: "Другой студент", email: "outsider@example.test", password: "secret123", city: "Алматы" });
    const job = await send("/jobs", "POST", { title: "Стажировка", company: "Команда", city: "Алматы", work_format: "Гибрид", employment_type: "Стажировка", salary: 150000, description: "Работа с проектом", requirements: "Базовые навыки" }, employer.token);
    const profile = await send("/students", "POST", { specialty: "Дизайн", university: "Университет", course: 2, skills: ["Figma", "CSS"], availability: "20 часов", work_format: "Гибрид", expected_salary: 140000, bio: "Делаю интерфейсы" }, student.token);
    const edited = await send(`/students/${profile.student.id}`, "PUT", { bio: "Новое описание" }, student.token);
    assert.deepEqual(edited.student.skills, ["Figma", "CSS"]);
    const application = await send("/applications", "POST", { job_id: job.job.id, cover_letter: "Хочу работать с вами" }, student.token);
    assert.equal(application.status, 201);
    assert.equal((await send("/applications", "POST", { job_id: job.job.id }, student.token)).status, 409);
    await send(`/applications/${application.application.id}`, "PUT", { status: "interview" }, employer.token);
    const sent = await send("/messages", "POST", { receiver_id: employer.user.id, text: "Обсудим стажировку?" }, student.token);
    assert.equal(sent.status, 201);
    const review = await send("/reviews", "POST", { role: "student", rating: 4, comment: "Нашёл вакансию и отправил отклик на стажировку.", consent: true });
    assert.equal(review.status, 201);
    await stop();
    await start();

    const anotherBrowser = await send("/auth/login", "POST", { email: "RESTART-STUDENT@example.test", password: "secret123" });
    assert.equal(anotherBrowser.status, 200);
    assert.equal(anotherBrowser.user.id, student.user.id);
    assert.equal(anotherBrowser.user.password_hash, undefined);
    assert.equal((await send(`/jobs/${job.job.id}`)).job.title, "Стажировка");
    const applications = await send("/applications", "GET", null, anotherBrowser.token);
    assert.equal(applications.applications[0].status, "interview");
    assert.equal(applications.applications[0].employer_id, employer.user.id);
    const employerAgain = await send("/auth/login", "POST", { email: "restart-employer@example.test", password: "secret123" });
    assert.equal((await send("/applications", "GET", null, employerAgain.token)).applications.length, 1);
    const contacts = await send("/messages/contacts", "GET", null, employerAgain.token);
    assert.equal(contacts.contacts[0].id, student.user.id);
    const history = await send(`/messages?peer=${student.user.id}`, "GET", null, employerAgain.token);
    assert.equal(history.messages[0].text, "Обсудим стажировку?");
    assert.equal((await send(`/messages?peer=${student.user.id}`, "GET", null, outsider.token)).messages.length, 0);
    assert.equal((await send("/reviews")).reviews[0].id, review.review.id);
    assert.equal((await send(`/jobs/${job.job.id}`, "PUT", { title: "Чужая правка" }, outsider.token)).status, 403);
    assert.equal((await send("/auth/register", "POST", { role: "student", name: "", email: "bad", password: "x" })).status, 400);
  } finally { await stop(); rmSync(folder, { recursive: true }); }
});
