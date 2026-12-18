import { Router } from "express";
import { validateReview } from "../../shared/reviews.js";

export function reviewRoutes(db) {
  const router = Router();
  router.get("/", async (_req, res) => {
    const reviews = await db.prepare("SELECT * FROM reviews ORDER BY id DESC").all();
    res.set("Cache-Control", "no-store");
    return res.json({ reviews, storage: "server" });
  });
  router.post("/", async (req, res) => {
    let data;
    try { data = validateReview(req.body); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    const fields = Object.keys(data);
    const result = await db.prepare(`INSERT INTO reviews (${fields.join(", ")}) VALUES (${fields.map(() => "?").join(", ")})`).run(...Object.values(data));
    const review = await db.prepare("SELECT * FROM reviews WHERE id = ?").get(result.lastInsertRowid);
    return res.status(201).json({ review, storage: "server" });
  });
  return router;
}
