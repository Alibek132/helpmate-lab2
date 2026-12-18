import { Router } from "express";
import { parseProfile } from "../model.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const profileFields = [
  "specialty",
  "university",
  "course",
  "skills",
  "availability",
  "work_format",
  "expected_salary",
  "bio",
];

function serializeProfile(body) {
  return {
    ...body,
    skills: JSON.stringify(
      Array.isArray(body.skills)
        ? body.skills
        : String(body.skills || "")
            .split(",")
            .map((skill) => skill.trim())
            .filter(Boolean),
    ),
  };
}

function validateProfile(data) {
  const missing = profileFields.filter((field) => !data[field] && data[field] !== 0);
  if (missing.length) return `Заполните поля: ${missing.join(", ")}`;
  if (!Number.isInteger(data.course) || data.course < 1 || data.course > 6) return "Курс должен быть от 1 до 6.";
  if (typeof data.expected_salary !== "number" || !Number.isFinite(data.expected_salary) || data.expected_salary < 0) return "Укажите ожидаемую оплату числом от 0.";
  for (const field of ["specialty", "university", "availability", "work_format", "bio"]) {
    if (typeof data[field] !== "string" || !data[field].trim() || data[field].length > 5000) return "Проверьте текстовые поля анкеты.";
  }
  return null;
}

async function selectProfile(db, id) {
  return await db
    .prepare(`
      SELECT student_profiles.*, users.name, users.email, users.city, users.avatar_image
      FROM student_profiles JOIN users ON users.id = student_profiles.user_id
      WHERE student_profiles.id = ?
    `)
    .get(id);
}

export function studentRoutes(db) {
  const router = Router();

  router.get("/", async (req, res) => {
    const search = `%${req.query.search || ""}%`;
    const city = req.query.city || "";
    const profiles = (await db
      .prepare(`
        SELECT student_profiles.*, users.name, users.email, users.city, users.avatar_image
        FROM student_profiles JOIN users ON users.id = student_profiles.user_id
        WHERE (users.name LIKE ? OR student_profiles.specialty LIKE ? OR student_profiles.skills LIKE ?)
          AND (? = '' OR users.city = ?)
        ORDER BY student_profiles.updated_at DESC, student_profiles.id DESC
      `)
      .all(search, search, search, city, city))
      .map(parseProfile);
    return res.json({ students: profiles });
  });

  router.get("/me/profile", requireAuth, requireRole("student"), async (req, res) => {
    const profile = await db
      .prepare(`
        SELECT student_profiles.*, users.name, users.email, users.city, users.avatar_image
        FROM student_profiles JOIN users ON users.id = student_profiles.user_id
        WHERE student_profiles.user_id = ?
      `)
      .get(req.user.id);
    return res.json({ student: parseProfile(profile) });
  });

  router.get("/:id", async (req, res) => {
    const profile = await selectProfile(db, req.params.id);
    if (!profile) return res.status(404).json({ error: "Анкета студента не найдена." });
    return res.json({ student: parseProfile(profile) });
  });

  router.post("/", requireAuth, requireRole("student"), async (req, res) => {
    const data = serializeProfile(req.body || {});
    const error = validateProfile(data);
    if (error) return res.status(400).json({ error });

    const existing = await db
      .prepare("SELECT id FROM student_profiles WHERE user_id = ?")
      .get(req.user.id);
    if (existing) {
      return res.status(409).json({ error: "Анкета уже существует. Используйте редактирование." });
    }

    const result = await db.prepare(`
      INSERT INTO student_profiles
        (user_id, specialty, university, course, skills, availability, work_format, expected_salary, bio)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(req.user.id, ...profileFields.map((field) => data[field]));
    return res.status(201).json({ student: parseProfile(await selectProfile(db, result.lastInsertRowid)) });
  });

  router.put("/:id", requireAuth, requireRole("student"), async (req, res) => {
    const current = await db.prepare("SELECT * FROM student_profiles WHERE id = ?").get(req.params.id);
    if (!current) return res.status(404).json({ error: "Анкета не найдена." });
    if (current.user_id !== req.user.id) {
      return res.status(403).json({ error: "Можно редактировать только свою анкету." });
    }

    const data = serializeProfile({ ...parseProfile(current), ...req.body });
    const error = validateProfile(data);
    if (error) return res.status(400).json({ error });
    await db.prepare(`
      UPDATE student_profiles SET
        specialty = ?, university = ?, course = ?, skills = ?, availability = ?,
        work_format = ?, expected_salary = ?, bio = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(...profileFields.map((field) => data[field]), req.params.id);
    return res.json({ student: parseProfile(await selectProfile(db, req.params.id)) });
  });

  router.delete("/:id", requireAuth, requireRole("student"), async (req, res) => {
    const profile = await db.prepare("SELECT * FROM student_profiles WHERE id = ?").get(req.params.id);
    if (!profile) return res.status(404).json({ error: "Анкета не найдена." });
    if (profile.user_id !== req.user.id) {
      return res.status(403).json({ error: "Можно удалить только свою анкету." });
    }
    await db.prepare("DELETE FROM student_profiles WHERE id = ?").run(req.params.id);
    return res.status(204).end();
  });

  return router;
}
