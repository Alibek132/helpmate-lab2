import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";

export function applicationRoutes(db) {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (req, res) => {
    const applications = await (req.user.role === "student"
      ? db.prepare(`
          SELECT applications.*, jobs.title, jobs.company, jobs.city, jobs.salary, jobs.employer_id
          FROM applications JOIN jobs ON jobs.id = applications.job_id
          WHERE applications.student_id = ?
          ORDER BY applications.created_at DESC
        `).all(req.user.id)
      : db.prepare(`
          SELECT applications.*, jobs.title, jobs.company, users.name AS student_name,
                 student_profiles.specialty
          FROM applications
          JOIN jobs ON jobs.id = applications.job_id
          JOIN users ON users.id = applications.student_id
          LEFT JOIN student_profiles ON student_profiles.user_id = users.id
          WHERE jobs.employer_id = ?
          ORDER BY applications.created_at DESC
        `).all(req.user.id));
    return res.json({ applications });
  });

  router.post("/", async (req, res) => {
    if (req.user.role !== "student") {
      return res.status(403).json({ error: "Отклик может отправить только студент." });
    }
    if (!Number.isSafeInteger(Number(req.body.job_id)) || Number(req.body.job_id) < 1 || (req.body.cover_letter !== undefined && (typeof req.body.cover_letter !== "string" || req.body.cover_letter.length > 4000))) return res.status(400).json({ error: "Проверьте вакансию и текст отклика." });
    const job = await db.prepare("SELECT id FROM jobs WHERE id = ?").get(req.body.job_id);
    if (!job) return res.status(404).json({ error: "Вакансия не найдена." });

    try {
      const result = await db
        .prepare(`
          INSERT INTO applications (job_id, student_id, cover_letter)
          VALUES (?, ?, ?)
        `)
        .run(req.body.job_id, req.user.id, req.body.cover_letter || "Хочу откликнуться на вакансию.");
      const application = await db
        .prepare("SELECT * FROM applications WHERE id = ?")
        .get(result.lastInsertRowid);
      return res.status(201).json({ application });
    } catch (error) {
      if (String(error).includes("UNIQUE")) {
        return res.status(409).json({ error: "Вы уже откликались на эту вакансию." });
      }
      throw error;
    }
  });

  router.put("/:id", async (req, res) => {
    if (req.user.role !== "employer") {
      return res.status(403).json({ error: "Статус меняет работодатель." });
    }
    const application = await db.prepare(`
      SELECT applications.*, jobs.employer_id
      FROM applications JOIN jobs ON jobs.id = applications.job_id
      WHERE applications.id = ?
    `).get(req.params.id);
    if (!application) return res.status(404).json({ error: "Отклик не найден." });
    if (application.employer_id !== req.user.id) {
      return res.status(403).json({ error: "Можно менять отклики только на свои вакансии." });
    }

    const allowed = ["new", "reviewed", "interview", "accepted", "rejected"];
    if (!allowed.includes(req.body.status)) {
      return res.status(400).json({ error: "Неизвестный статус отклика." });
    }
    await db.prepare("UPDATE applications SET status = ? WHERE id = ?").run(
      req.body.status,
      req.params.id,
    );
    return res.json({
      application: await db.prepare("SELECT * FROM applications WHERE id = ?").get(req.params.id),
    });
  });

  router.delete("/:id", async (req, res) => {
    const application = await db.prepare("SELECT * FROM applications WHERE id = ?").get(req.params.id);
    if (!application) return res.status(404).json({ error: "Отклик не найден." });
    if (req.user.role !== "student" || application.student_id !== req.user.id) {
      return res.status(403).json({ error: "Можно удалить только свой отклик." });
    }
    await db.prepare("DELETE FROM applications WHERE id = ?").run(req.params.id);
    return res.status(204).end();
  });

  return router;
}
