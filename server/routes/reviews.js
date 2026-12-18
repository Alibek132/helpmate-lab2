import { Router } from "express";
import { validateReview } from "../../shared/reviews.js";
import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { requireAuth } from "../middleware/auth.js";

function optionalAuth(req, res, next) {
  return req.headers.authorization ? requireAuth(req, res, next) : next();
}

function publicReview(row, userId) {
  const { guest_delete_hash, seed_key, user_id, ...review } = row;
  return { ...review, can_delete: !row.is_demo && userId != null && Number(user_id) === Number(userId) };
}

const hash = (token) => createHash("sha256").update(token).digest("hex");

export function reviewRoutes(db) {
  const router = Router();
  router.use(optionalAuth);
  router.get("/", async (req, res) => {
    const reviews = await db.prepare("SELECT * FROM reviews ORDER BY id DESC").all();
    res.set("Cache-Control", "no-store");
    return res.json({ reviews: reviews.map((row) => publicReview(row, req.user?.id)), storage: "server" });
  });
  router.post("/", async (req, res) => {
    let data;
    try { data = validateReview(req.body); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    const fields = Object.keys(data);
    const deleteToken = req.user ? null : randomBytes(32).toString("base64url");
    const result = await db.prepare(`INSERT INTO reviews (${fields.join(", ")}, user_id, guest_delete_hash) VALUES (${fields.map(() => "?").join(", ")}, ?, ?)`).run(...Object.values(data), req.user?.id ?? null, deleteToken ? hash(deleteToken) : null);
    const review = await db.prepare("SELECT * FROM reviews WHERE id = ?").get(result.lastInsertRowid);
    return res.status(201).json({ review: publicReview(review, req.user?.id), storage: "server", ...(deleteToken ? { delete_token: deleteToken } : {}) });
  });

  router.delete("/:id", async (req, res) => {
    const review = await db.prepare("SELECT * FROM reviews WHERE id = ?").get(req.params.id);
    if (!review) return res.status(404).json({ error: "Отзыв уже удалён или не найден." });
    const owner = req.user && review.user_id != null && Number(review.user_id) === Number(req.user.id);
    const token = req.headers["x-review-delete-token"];
    const guest = typeof token === "string" && token.length <= 100 && review.guest_delete_hash && timingSafeEqual(Buffer.from(hash(token), "hex"), Buffer.from(review.guest_delete_hash, "hex"));
    if (review.is_demo || (!owner && !guest)) return res.status(403).json({ error: "Можно удалить только свой отзыв." });
    await db.prepare("DELETE FROM reviews WHERE id = ?").run(req.params.id);
    return res.status(204).end();
  });
  return router;
}
