import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { sampleJobs, sampleReviews } from "../shared/demoContent.js";

export async function seedDemoContent(db) {
  const email = "demo-catalog@helpmate.example";
  let employer = await db.prepare("SELECT id, role, name FROM users WHERE email = ?").get(email);
  if (!employer) {
    await db.prepare("INSERT OR IGNORE INTO users (role, name, email, password_hash, city) VALUES (?, ?, ?, ?, ?)").run("employer", "HelpMate · демонстрационный каталог", email, await bcrypt.hash(randomBytes(32).toString("base64url"), 10), "Алматы");
    employer = await db.prepare("SELECT id, role, name FROM users WHERE email = ?").get(email);
  }
  if (employer.role !== "employer" || employer.name !== "HelpMate · демонстрационный каталог") throw new Error("Адрес демонстрационного каталога занят другим аккаунтом.");
  for (const item of sampleJobs) {
    await db.prepare(`INSERT OR IGNORE INTO jobs (employer_id, title, company, city, work_format, employment_type, salary, description, requirements, is_demo, seed_key) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`)
      .run(employer.id, item.title, item.company, item.city, item.work_format, item.employment_type, item.salary, item.description, item.requirements, `demo-job-${item.key}`);
  }
  for (const item of sampleReviews) {
    await db.prepare(`INSERT OR IGNORE INTO reviews (name, role, rating, comment, improvements, is_demo, seed_key) VALUES (?, ?, ?, ?, ?, 1, ?)`)
      .run(item.name, item.role, item.rating, item.comment, item.improvements, `demo-review-${item.key}`);
  }
  return { jobs: sampleJobs.length, reviews: sampleReviews.length };
}
