import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { validImage } from "../image.js";

const jobFields = [
  "title",
  "company",
  "city",
  "work_format",
  "employment_type",
  "salary",
  "description",
  "requirements",
];

function validateJob(body) {
  if (!body || typeof body !== "object") return "Заполните данные вакансии.";
  const missing = jobFields.filter((field) => body[field] === undefined || body[field] === "");
  if (missing.length) return `Заполните поля: ${missing.join(", ")}`;
  if (jobFields.some((field) => field !== "salary" && (typeof body[field] !== "string" || !body[field].trim() || body[field].length > 5000))) return "Проверьте текстовые поля вакансии.";
  if (typeof body.salary !== "number" || !Number.isFinite(body.salary) || body.salary < 0) return "Укажите оплату числом от 0.";
  return null;
}

export function jobRoutes(db) {
  const router = Router();

  router.get("/", async (req, res) => {
    const search = `%${req.query.search || ""}%`;
    const city = req.query.city || "";
    const format = req.query.format || "";
    const jobs = await db
      .prepare(`
        SELECT jobs.*, users.name AS employer_name, users.avatar_image AS employer_avatar
        FROM jobs
        JOIN users ON users.id = jobs.employer_id
        WHERE (jobs.title LIKE ? OR jobs.company LIKE ? OR jobs.description LIKE ?)
          AND (? = '' OR jobs.city = ?)
          AND (? = '' OR jobs.work_format = ?)
        ORDER BY jobs.created_at DESC, jobs.id DESC
      `)
      .all(search, search, search, city, city, format, format);
    return res.json({ jobs });
  });

  router.get("/:id", async (req, res) => {
    const job = await db
      .prepare(`
        SELECT jobs.*, users.name AS employer_name, users.email AS employer_email, users.avatar_image AS employer_avatar
        FROM jobs JOIN users ON users.id = jobs.employer_id
        WHERE jobs.id = ?
      `)
      .get(req.params.id);
    if (!job) return res.status(404).json({ error: "Вакансия не найдена." });
    return res.json({ job });
  });

  router.post("/", requireAuth, requireRole("employer"), async (req, res) => {
    const error = validateJob(req.body);
    if (error) return res.status(400).json({ error });
    if (req.body.photo_image != null && !validImage(req.body.photo_image)) return res.status(400).json({ error: "Недопустимое фото вакансии." });

    const values = jobFields.map((field) => req.body[field]);
    const result = await db
      .prepare(`
        INSERT INTO jobs
          (employer_id, title, company, city, work_format, employment_type, salary, description, requirements, photo_image)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(req.user.id, ...values, req.body.photo_image || null);
    const job = await db.prepare("SELECT * FROM jobs WHERE id = ?").get(result.lastInsertRowid);
    return res.status(201).json({ job });
  });

  router.put("/:id", requireAuth, requireRole("employer"), async (req, res) => {
    const current = await db.prepare("SELECT * FROM jobs WHERE id = ?").get(req.params.id);
    if (!current) return res.status(404).json({ error: "Вакансия не найдена." });
    if (current.employer_id !== req.user.id) {
      return res.status(403).json({ error: "Можно менять только свои вакансии." });
    }

    const nextJob = Object.fromEntries(
      jobFields.map((field) => [field, req.body[field] ?? current[field]]),
    );
    if (req.body.photo_image !== undefined && !validImage(req.body.photo_image)) return res.status(400).json({ error: "Недопустимое фото вакансии." });
    const error = validateJob(nextJob);
    if (error) return res.status(400).json({ error });

    await db.prepare(`
      UPDATE jobs SET
        title = ?, company = ?, city = ?, work_format = ?, employment_type = ?,
        salary = ?, description = ?, requirements = ?, photo_image = ?
      WHERE id = ?
    `).run(...jobFields.map((field) => nextJob[field]), req.body.photo_image === undefined ? current.photo_image : req.body.photo_image, req.params.id);
    return res.json({ job: await db.prepare("SELECT * FROM jobs WHERE id = ?").get(req.params.id) });
  });

  router.delete("/:id", requireAuth, requireRole("employer"), async (req, res) => {
    const job = await db.prepare("SELECT * FROM jobs WHERE id = ?").get(req.params.id);
    if (!job) return res.status(404).json({ error: "Вакансия не найдена." });
    if (job.employer_id !== req.user.id) {
      return res.status(403).json({ error: "Можно удалить только свою вакансию." });
    }
    await db.prepare("DELETE FROM jobs WHERE id = ?").run(req.params.id);
    return res.status(204).end();
  });

  return router;
}
