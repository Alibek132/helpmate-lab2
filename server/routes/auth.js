import { Router } from "express";
import bcrypt from "bcryptjs";
import { createToken, requireAuth } from "../middleware/auth.js";
import { publicUser } from "../model.js";
import { validImage } from "../image.js";

export function authRoutes(db) {
  const router = Router();

  router.post("/register", async (req, res) => {
    const { role, name, email, password, city = "Алматы" } = req.body || {};

    if (!["student", "employer"].includes(role) || typeof name !== "string" || !name.trim() || name.length > 100 || typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || email.length > 254 || typeof password !== "string" || typeof city !== "string" || !city.trim() || city.length > 100) {
      return res.status(400).json({ error: "Заполните имя, email, пароль и выберите роль." });
    }

    if (password.length < 6 || Buffer.byteLength(password, "utf8") > 72) {
      return res.status(400).json({ error: "Пароль должен содержать минимум 6 символов и занимать не больше 72 байт." });
    }

    try {
      const result = await db
        .prepare(
          "INSERT INTO users (role, name, email, password_hash, city) VALUES (?, ?, ?, ?, ?)",
        )
        .run(role, name.trim(), email.trim().toLowerCase(), await bcrypt.hash(password, 10), city.trim());
      const user = await db.prepare("SELECT * FROM users WHERE id = ?").get(result.lastInsertRowid);
      return res.status(201).json({ token: createToken(user), user: publicUser(user) });
    } catch (error) {
      if (String(error).includes("UNIQUE") || String(error).includes("SQLITE_CONSTRAINT_UNIQUE")) {
        return res.status(409).json({ error: "Пользователь с таким email уже существует." });
      }
      throw error;
    }
  });

  router.post("/login", async (req, res) => {
    if (typeof req.body?.email !== "string" || typeof req.body?.password !== "string") return res.status(400).json({ error: "Введите email и пароль." });
    const email = req.body.email.trim().toLowerCase();
    const user = await db.prepare("SELECT * FROM users WHERE email = ?").get(email);

    if (!user || !(await bcrypt.compare(req.body.password, user.password_hash))) {
      return res.status(401).json({ error: "Неверный email или пароль." });
    }

    return res.json({ token: createToken(user), user: publicUser(user) });
  });

  router.get("/me", requireAuth, async (req, res) => {
    const user = await db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
    if (!user) return res.status(404).json({ error: "Пользователь не найден." });
    return res.json({ user: publicUser(user) });
  });

  router.put("/me/avatar", requireAuth, async (req, res) => {
    const avatar = req.body.avatar_image;
    if (!validImage(avatar)) return res.status(400).json({ error: "Выберите фото JPEG, PNG или WebP размером до 450 КБ." });
    await db.prepare("UPDATE users SET avatar_image = ? WHERE id = ?").run(avatar, req.user.id);
    const user = await db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
    return res.json({ user: publicUser(user) });
  });

  return router;
}
