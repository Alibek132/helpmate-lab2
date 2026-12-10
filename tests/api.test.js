import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createApp, createDatabase } from "../server/server.js";

let database;
let server;
let baseUrl;

before(async () => {
  database = createDatabase(":memory:");
  server = createApp(database).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  database.close();
});

async function api(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = response.status === 204 ? null : await response.json();
  return { response, data };
}

test("health endpoint confirms SQLite connection", async () => {
  const { response, data } = await api("/health");
  assert.equal(response.status, 200);
  assert.equal(data.status, "ok");
  assert.equal(data.database, "sqlite");
});

test("authentication registers and logs in a user", async () => {
  const credentials = {
    role: "student",
    name: "Тестовый Студент",
    email: "test.student@helpmate.kz",
    password: "secret123",
    city: "Шымкент",
  };
  const registered = await api("/auth/register", { method: "POST", body: credentials });
  assert.equal(registered.response.status, 201);
  assert.ok(registered.data.token);
  assert.equal(registered.data.user.password_hash, undefined);

  const loggedIn = await api("/auth/login", {
    method: "POST",
    body: { email: credentials.email, password: credentials.password },
  });
  assert.equal(loggedIn.response.status, 200);
  assert.equal(loggedIn.data.user.email, credentials.email);
});

test("jobs API supports Create, Read, Update and Delete", async () => {
  const session = await api("/auth/login", {
    method: "POST",
    body: { email: "employer@helpmate.kz", password: "employer123" },
  });
  const headers = { Authorization: `Bearer ${session.data.token}` };
  const jobData = {
    title: "React стажер",
    company: "Test Company",
    city: "Алматы",
    work_format: "Удаленно",
    employment_type: "Стажировка",
    salary: 175000,
    description: "Разработка компонентов.",
    requirements: "Знание React.",
  };

  const created = await api("/jobs", { method: "POST", headers, body: jobData });
  assert.equal(created.response.status, 201);
  const jobId = created.data.job.id;

  const read = await api(`/jobs/${jobId}`);
  assert.equal(read.data.job.title, jobData.title);

  const updated = await api(`/jobs/${jobId}`, {
    method: "PUT",
    headers,
    body: { salary: 190000 },
  });
  assert.equal(updated.data.job.salary, 190000);

  const removed = await api(`/jobs/${jobId}`, { method: "DELETE", headers });
  assert.equal(removed.response.status, 204);
  const missing = await api(`/jobs/${jobId}`);
  assert.equal(missing.response.status, 404);
});

test("student profile and application are stored in database", async () => {
  const registration = await api("/auth/register", {
    method: "POST",
    body: {
      role: "student",
      name: "Мади Касымов",
      email: "madi@helpmate.kz",
      password: "secret123",
      city: "Астана",
    },
  });
  const headers = { Authorization: `Bearer ${registration.data.token}` };

  const profile = await api("/students", {
    method: "POST",
    headers,
    body: {
      specialty: "QA Engineer",
      university: "ENU",
      course: 3,
      skills: ["Postman", "SQL"],
      availability: "20 часов в неделю",
      work_format: "Удаленно",
      expected_salary: 150000,
      bio: "Тестирую учебные веб-приложения.",
    },
  });
  assert.equal(profile.response.status, 201);
  assert.deepEqual(profile.data.student.skills, ["Postman", "SQL"]);

  const application = await api("/applications", {
    method: "POST",
    headers,
    body: { job_id: 1, cover_letter: "Готов выполнить тестовое задание." },
  });
  assert.equal(application.response.status, 201);

  const applications = await api("/applications", { headers });
  assert.equal(applications.data.applications.length, 1);
  assert.equal(applications.data.applications[0].job_id, 1);
});

test("avatar and job photo are saved and returned to visitors", async () => {
  const photo = "data:image/jpeg;base64,/9j/4AAQ";
  const studentSession = await api("/auth/login", {
    method: "POST", body: { email: "student@helpmate.kz", password: "student123" },
  });
  const studentToken = studentSession.data.token;
  const avatar = await api("/auth/me/avatar", {
    method: "PUT", headers: { Authorization: `Bearer ${studentToken}` },
    body: { avatar_image: photo },
  });
  assert.equal(avatar.response.status, 200);
  assert.equal(avatar.data.user.avatar_image, photo);
  const profiles = await api("/students");
  assert.equal(profiles.data.students.find((item) => item.user_id === studentSession.data.user.id).avatar_image, photo);

  const employerSession = await api("/auth/login", {
    method: "POST", body: { email: "employer@helpmate.kz", password: "employer123" },
  });
  const created = await api("/jobs", {
    method: "POST", headers: { Authorization: `Bearer ${employerSession.data.token}` },
    body: {
      title: "Фото вакансии", company: "Test Company", city: "Алматы",
      work_format: "Гибрид", employment_type: "Стажировка", salary: 100000,
      description: "Описание", requirements: "Требования", photo_image: photo,
    },
  });
  assert.equal(created.response.status, 201);
  const visible = await api(`/jobs/${created.data.job.id}`);
  assert.equal(visible.data.job.photo_image, photo);
  const removedPhoto = await api(`/jobs/${created.data.job.id}`, {
    method: "PUT", headers: { Authorization: `Bearer ${employerSession.data.token}` },
    body: { photo_image: null },
  });
  assert.equal(removedPhoto.response.status, 200);
  assert.equal(removedPhoto.data.job.photo_image, null);

  const invalid = await api("/auth/me/avatar", {
    method: "PUT", headers: { Authorization: `Bearer ${studentToken}` },
    body: { avatar_image: "data:image/svg+xml;base64,PHN2Zz4=" },
  });
  assert.equal(invalid.response.status, 400);
});

test("asynchronous database shares registration and published jobs across sessions", async () => {
  const local = createDatabase(":memory:");
  const asyncDatabase = {
    prepare(sql) {
      const statement = local.prepare(sql);
      return {
        get: async (...args) => statement.get(...args),
        all: async (...args) => statement.all(...args),
        run: async (...args) => statement.run(...args),
      };
    },
  };
  const sharedServer = createApp(asyncDatabase).listen(0);
  await new Promise((resolve) => sharedServer.once("listening", resolve));
  const url = `http://127.0.0.1:${sharedServer.address().port}/api`;
  const send = async (path, method = "GET", body, token) => {
    const response = await fetch(`${url}${path}`, {
      method,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, data: await response.json() };
  };

  try {
    const employer = await send("/auth/register", "POST", {
      role: "employer", name: "Новый работодатель", email: "shared-employer@example.test",
      password: "secret123", city: "Алматы",
    });
    assert.equal(employer.status, 201);

    const published = await send("/jobs", "POST", {
      title: "Новая общая вакансия", company: "Test Team", city: "Алматы",
      work_format: "Гибрид", employment_type: "Стажировка", salary: 100000,
      description: "Работа с командой.", requirements: "Базовые навыки.",
    }, employer.data.token);
    assert.equal(published.status, 201);

    const visitor = await send("/jobs?search=Новая общая вакансия");
    assert.equal(visitor.data.jobs.length, 1);
    assert.equal(visitor.data.jobs[0].id, published.data.job.id);

    const anotherSession = await send("/auth/login", "POST", {
      email: "shared-employer@example.test", password: "secret123",
    });
    assert.equal(anotherSession.status, 200);
    assert.equal(anotherSession.data.user.id, employer.data.user.id);
  } finally {
    await new Promise((resolve) => sharedServer.close(resolve));
    local.close();
  }
});
