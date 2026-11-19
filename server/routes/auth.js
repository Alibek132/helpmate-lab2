import { Router } from "express";
import bcrypt from "bcryptjs";
import { createToken, requireAuth } from "../middleware/auth.js";
import { publicUser } from "../db.js";

export function authRoutes(db) {
  const router = Router();

  router.post("/register", (req, res) => {
    const { role, name, email, password, city = "Алматы" } = req.body;

    if (!["student", "employer"].includes(role) || !name || !email || !password) {
      return res.status(400).json({ error: "Заполните имя, email, пароль и выберите роль." });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: "Пароль должен содержать минимум 6 символов." });
    }

    try {
      const result = db
        .prepare(
          "INSERT INTO users (role, name, email, password_hash, city) VALUES (?, ?, ?, ?, ?)",
        )
        .run(role, name.trim(), email.trim().toLowerCase(), bcrypt.hashSync(password, 10), city);
      const user = db.prepare("SELECT * FROM users WHERE id = ?").get(result.lastInsertRowid);
      return res.status(201).json({ token: createToken(user), user: publicUser(user) });
    } catch (error) {
      if (String(error).includes("UNIQUE")) {
        return res.status(409).json({ error: "Пользователь с таким email уже существует." });
      }
      throw error;
    }
  });

  router.post("/login", (req, res) => {
    const email = req.body.email?.trim().toLowerCase();
    const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);

    if (!user || !bcrypt.compareSync(req.body.password || "", user.password_hash)) {
      return res.status(401).json({ error: "Неверный email или пароль." });
    }

    return res.json({ token: createToken(user), user: publicUser(user) });
  });

  router.get("/me", requireAuth, (req, res) => {
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
    if (!user) return res.status(404).json({ error: "Пользователь не найден." });
    return res.json({ user: publicUser(user) });
  });

  return router;
}
