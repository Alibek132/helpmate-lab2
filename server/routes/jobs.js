import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";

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
  const missing = jobFields.filter((field) => body[field] === undefined || body[field] === "");
  return missing.length ? `Заполните поля: ${missing.join(", ")}` : null;
}

export function jobRoutes(db) {
  const router = Router();

  router.get("/", async (req, res) => {
    const search = `%${req.query.search || ""}%`;
    const city = req.query.city || "";
    const format = req.query.format || "";
    const jobs = await db
      .prepare(`
        SELECT jobs.*, users.name AS employer_name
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
        SELECT jobs.*, users.name AS employer_name, users.email AS employer_email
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

    const values = jobFields.map((field) => req.body[field]);
    const result = await db
      .prepare(`
        INSERT INTO jobs
          (employer_id, title, company, city, work_format, employment_type, salary, description, requirements)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(req.user.id, ...values);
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
    const error = validateJob(nextJob);
    if (error) return res.status(400).json({ error });

    await db.prepare(`
      UPDATE jobs SET
        title = ?, company = ?, city = ?, work_format = ?, employment_type = ?,
        salary = ?, description = ?, requirements = ?
      WHERE id = ?
    `).run(...jobFields.map((field) => nextJob[field]), req.params.id);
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
