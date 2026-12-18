import express from "express";
import cors from "cors";
import { authRoutes } from "./routes/auth.js";
import { jobRoutes } from "./routes/jobs.js";
import { studentRoutes } from "./routes/students.js";
import { applicationRoutes } from "./routes/applications.js";
import { messageRoutes } from "./routes/messages.js";
import { reviewRoutes } from "./routes/reviews.js";

// createApp получает базу данных снаружи. Это упрощает тестирование API.
export function createApp(db) {
  const app = express();
  app.disable("x-powered-by");
  app.use("/api", (_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });

  app.use(cors({ origin: true }));
  app.use(express.json({ limit: "2mb" }));
  app.use((req, res, next) => {
    if (["POST", "PUT", "PATCH"].includes(req.method) && (!req.body || typeof req.body !== "object" || Array.isArray(req.body))) return res.status(400).json({ error: "Отправьте данные формы в формате JSON." });
    next();
  });

  app.get("/api/health", async (_req, res) => {
    await db.prepare("SELECT 1 AS connected").get();
    res.json({ status: "ok", database: process.env.TURSO_DATABASE_URL ? "turso" : "sqlite", timestamp: new Date().toISOString() });
  });

  app.get("/api/stats", async (_req, res) => {
    const jobs = (await db.prepare("SELECT COUNT(*) AS count FROM jobs").get()).count;
    const demo_jobs = (await db.prepare("SELECT COUNT(*) AS count FROM jobs WHERE is_demo = 1").get()).count;
    const students = (await db.prepare("SELECT COUNT(*) AS count FROM student_profiles").get()).count;
    const cities = (await db
      .prepare("SELECT COUNT(DISTINCT city) AS count FROM users")
      .get()).count;
    res.json({ jobs, students, cities, demo_jobs });
  });

  app.use("/api/auth", authRoutes(db));
  app.use("/api/jobs", jobRoutes(db));
  app.use("/api/students", studentRoutes(db));
  app.use("/api/applications", applicationRoutes(db));
  app.use("/api/messages", messageRoutes(db));
  app.use("/api/reviews", reviewRoutes(db));

  app.use((req, res) => {
    res.status(404).json({ error: `Маршрут ${req.method} ${req.path} не найден.` });
  });

  app.use((error, _req, res, _next) => {
    console.error(error);
    const status = error.type === "entity.too.large" ? 413 : error.type === "entity.parse.failed" ? 400 : 500;
    res.status(status).json({ error: status === 413 ? "Изображение или данные слишком большие." : status === 400 ? "Не удалось прочитать данные формы." : "Внутренняя ошибка сервера." });
  });

  return app;
}
