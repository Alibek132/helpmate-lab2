import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import { createRemoteDatabase } from "../server/remote-db.js";

// Проверка создаёт только собственные тестовые записи и удаляет их после завершения.
// Требуются серверные переменные Turso. Значения ключей и паролей не выводятся.
const base = process.env.HELPMATE_VERIFY_URL || "https://helpmate-lab2.vercel.app";
if (!process.env.TURSO_DATABASE_URL || !process.env.TURSO_AUTH_TOKEN) throw new Error("Нужны переменные общей базы для очистки тестовых данных.");
const db = await createRemoteDatabase();
const marker = `check-${randomUUID()}`;
const password = randomBytes(24).toString("base64url");
const employerEmail = `${marker}-employer@example.test`;
const studentEmail = `${marker}-student@example.test`;
let reviewId;
const send = async (path, method = "GET", body, token, deleteToken) => {
  const response = await fetch(base + "/api" + path, {
    method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(deleteToken ? { "X-Review-Delete-Token": deleteToken } : {}) },
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(30000),
  });
  const data = response.status === 204 ? null : await response.json();
  if (!response.ok) throw new Error(`${method} ${path} — ${response.status} — ${data?.error}`);
  return data;
};
try {
  const health = await send("/health");
  assert.equal(health.database, "turso");
  console.log("PASS shared Turso connection");
  const employer = await send("/auth/register", "POST", { role: "employer", name: "Техническая проверка работодателя", email: employerEmail, password, city: "Алматы" });
  const student = await send("/auth/register", "POST", { role: "student", name: "Техническая проверка студента", email: studentEmail, password, city: "Астана" });
  assert.equal(student.user.password_hash, undefined);
  const secondSession = await send("/auth/login", "POST", { email: studentEmail, password });
  assert.equal(secondSession.user.id, student.user.id);
  console.log("PASS registration and sign-in from an independent session");
  const photo = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/RdoAAAAASUVORK5CYII=";
  await send("/auth/me/avatar", "PUT", { avatar_image: photo }, student.token);
  assert.equal((await send("/auth/me", "GET", null, secondSession.token)).user.avatar_image, photo);
  console.log("PASS avatar saved for both sessions");
  const job = (await send("/jobs", "POST", { title: `Техническая проверка ${marker}`, company: "Проверка развёртывания", city: "Алматы", work_format: "Гибрид", employment_type: "Стажировка", salary: 100000, description: "Временная запись для проверки сайта. Будет удалена.", requirements: "Техническая проверка", photo_image: photo }, employer.token)).job;
  assert.equal((await send(`/jobs/${job.id}`)).job.photo_image, photo);
  await send(`/jobs/${job.id}`, "PUT", { salary: 110000 }, employer.token);
  assert.equal((await send(`/jobs/${job.id}`)).job.salary, 110000);
  console.log("PASS vacancy, photo, visitor visibility and editing");
  const profile = (await send("/students", "POST", { specialty: "Тестирование", university: "Тестовая запись", course: 2, skills: ["SQL", "React"], availability: "20 часов", work_format: "Гибрид", expected_salary: 100000, bio: "Временная техническая проверка" }, student.token)).student;
  await send(`/students/${profile.id}`, "PUT", { bio: "Проверка сохранения изменений" }, secondSession.token);
  const visibleProfile = (await send(`/students/${profile.id}`)).student;
  assert.deepEqual(visibleProfile.skills, ["SQL", "React"]);
  assert.equal(visibleProfile.avatar_image, photo);
  console.log("PASS student profile visible and editable across sessions");
  const application = (await send("/applications", "POST", { job_id: job.id, cover_letter: "Техническая проверка отклика" }, secondSession.token)).application;
  const received = await send("/applications", "GET", null, employer.token);
  assert(received.applications.some((item) => item.id === application.id));
  await send(`/applications/${application.id}`, "PUT", { status: "interview" }, employer.token);
  assert((await send("/applications", "GET", null, student.token)).applications.some((item) => item.id === application.id && item.status === "interview"));
  console.log("PASS application delivered to employer and status visible to student");
  await send("/messages", "POST", { receiver_id: employer.user.id, text: "Техническая проверка переписки" }, student.token);
  const history = await send(`/messages?peer=${student.user.id}`, "GET", null, employer.token);
  assert(history.messages.some((message) => message.text === "Техническая проверка переписки"));
  assert((await send("/messages/contacts", "GET", null, employer.token)).contacts.some((person) => person.id === student.user.id));
  console.log("PASS private conversations and contact selection");
  const review = (await send("/reviews", "POST", { name: marker, role: "student", rating: 4, comment: "Техническая проверка сохранения отзывов. Это тест сайта, не ответ участника исследования.", consent: true }, secondSession.token)).review;
  reviewId = review.id;
  const published = await send("/reviews");
  assert.equal(published.storage, "server");
  assert(published.reviews.some((item) => item.id === reviewId));
  console.log("PASS review visible to an independent visitor");
  const denied = await fetch(base + `/api/reviews/${reviewId}`, { method: "DELETE", headers: { Authorization: `Bearer ${employer.token}` } });
  assert.equal(denied.status, 403);
  assert.equal((await send("/reviews", "GET", null, secondSession.token)).reviews.find((item) => item.id === reviewId).can_delete, true);
  await send(`/reviews/${reviewId}`, "DELETE", null, secondSession.token);
  assert(!(await send("/reviews")).reviews.some((item) => item.id === reviewId));
  console.log("PASS author deletion and rejection of another account");
  const guest = await send("/reviews", "POST", { name: marker, role: "other", rating: 3, comment: "Техническая проверка гостевого удаления. Это тестовая запись, не отзыв участника.", consent: true });
  assert(guest.delete_token);
  await send(`/reviews/${guest.review.id}`, "DELETE", null, null, guest.delete_token);
  console.log("PASS guest deletion with private receipt");
} finally {
  await db.prepare("DELETE FROM reviews WHERE name = ?").run(marker);
  const users = await db.prepare("SELECT id FROM users WHERE email IN (?, ?)").all(employerEmail, studentEmail);
  for (const { id } of users) {
    await db.prepare("DELETE FROM messages WHERE sender_id = ? OR receiver_id = ?").run(id, id);
    await db.prepare("DELETE FROM applications WHERE student_id = ? OR job_id IN (SELECT id FROM jobs WHERE employer_id = ?)").run(id, id);
    await db.prepare("DELETE FROM student_profiles WHERE user_id = ?").run(id);
    await db.prepare("DELETE FROM jobs WHERE employer_id = ?").run(id);
    await db.prepare("DELETE FROM users WHERE id = ?").run(id);
  }
  console.log("Temporary verification records removed");
  db.close();
}
