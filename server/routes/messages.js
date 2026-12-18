import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";

export function messageRoutes(db) {
  const router = Router();
  router.use(requireAuth);

  router.get("/contacts", async (req, res) => {
    const contacts = await db.prepare(`
      SELECT users.id, users.name, users.role, users.avatar_image,
        (SELECT text FROM messages WHERE (sender_id = users.id AND receiver_id = ?) OR (receiver_id = users.id AND sender_id = ?) ORDER BY id DESC LIMIT 1) AS last_message
      FROM users WHERE users.id != ? AND users.id IN (
        SELECT sender_id FROM messages WHERE receiver_id = ?
        UNION SELECT receiver_id FROM messages WHERE sender_id = ?
      ) ORDER BY users.name
    `).all(req.user.id, req.user.id, req.user.id, req.user.id, req.user.id);
    return res.json({ contacts });
  });

  router.get("/contacts/:id", async (req, res) => {
    const contact = await db.prepare("SELECT id, name, role, avatar_image FROM users WHERE id = ?").get(req.params.id);
    if (!contact || contact.id === req.user.id) return res.status(404).json({ error: "Собеседник не найден." });
    return res.json({ contact });
  });

  router.get("/", async (req, res) => {
    const messages = await db.prepare(`
      SELECT messages.*,
             sender.name AS sender_name,
             receiver.name AS receiver_name
      FROM messages
      JOIN users AS sender ON sender.id = messages.sender_id
      JOIN users AS receiver ON receiver.id = messages.receiver_id
      WHERE (messages.sender_id = ? OR messages.receiver_id = ?)
        AND (? = '' OR messages.sender_id = ? OR messages.receiver_id = ?)
      ORDER BY messages.created_at ASC, messages.id ASC
    `).all(req.user.id, req.user.id, req.query.peer || "", req.query.peer || "", req.query.peer || "");
    return res.json({ messages });
  });

  router.post("/", async (req, res) => {
    if (!Number.isSafeInteger(Number(req.body.receiver_id)) || Number(req.body.receiver_id) < 1 || typeof req.body.text !== "string" || !req.body.text.trim() || req.body.text.length > 3000) {
      return res.status(400).json({ error: "Выберите получателя и напишите сообщение." });
    }
    const receiver = await db.prepare("SELECT id FROM users WHERE id = ?").get(req.body.receiver_id);
    if (!receiver) return res.status(404).json({ error: "Получатель не найден." });
    if (Number(receiver.id) === Number(req.user.id)) return res.status(400).json({ error: "Выберите другого собеседника." });
    const result = await db
      .prepare("INSERT INTO messages (sender_id, receiver_id, text) VALUES (?, ?, ?)")
      .run(req.user.id, req.body.receiver_id, req.body.text.trim());
    return res.status(201).json({
      message: await db.prepare("SELECT * FROM messages WHERE id = ?").get(result.lastInsertRowid),
    });
  });

  router.delete("/:id", async (req, res) => {
    const message = await db.prepare("SELECT * FROM messages WHERE id = ?").get(req.params.id);
    if (!message) return res.status(404).json({ error: "Сообщение не найдено." });
    if (message.sender_id !== req.user.id) {
      return res.status(403).json({ error: "Можно удалить только своё сообщение." });
    }
    await db.prepare("DELETE FROM messages WHERE id = ?").run(req.params.id);
    return res.status(204).end();
  });

  return router;
}
