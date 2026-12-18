import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import bcrypt from "bcryptjs";
import { schemaSql, schemaAdditions, schemaIndexes } from "./schema.js";

// SQLite хранит все данные проекта в одном локальном файле.
export function createDatabase(databasePath = process.env.DB_PATH || "./database/helpmate.db") {
  const finalPath = databasePath === ":memory:" ? databasePath : resolve(databasePath);

  if (finalPath !== ":memory:") {
    mkdirSync(dirname(finalPath), { recursive: true });
  }

  const db = new DatabaseSync(finalPath);
  db.exec("PRAGMA foreign_keys = ON;");

  if (finalPath !== ":memory:") {
    db.exec("PRAGMA journal_mode = WAL;");
  }

  createTables(db);
  seedDatabase(db);
  return db;
}



function createTables(db) {
  db.exec(schemaSql);
  // Добавляем новые поля и в базу, созданную до появления загрузки фото.
  for (const [table, column, definition] of schemaAdditions) {
    const columns = db.prepare(`PRAGMA table_info(${table})`).all();
    if (!columns.some((item) => item.name === column)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  }
  for (const statement of schemaIndexes) db.exec(statement);
}

function seedDatabase(db) {
  const existing = db.prepare("SELECT COUNT(*) AS count FROM users").get().count;
  if (existing > 0) return;

  const studentPassword = bcrypt.hashSync("student123", 10);
  const employerPassword = bcrypt.hashSync("employer123", 10);

  const addUser = db.prepare(`
    INSERT INTO users (role, name, email, password_hash, city)
    VALUES (?, ?, ?, ?, ?)
  `);

  const aidanaId = Number(
    addUser.run("student", "Айдана Серикова", "student@helpmate.kz", studentPassword, "Алматы")
      .lastInsertRowid,
  );
  const employerId = Number(
    addUser.run("employer", "Алия Нурова", "employer@helpmate.kz", employerPassword, "Алматы")
      .lastInsertRowid,
  );
  const diasId = Number(
    addUser.run("student", "Диас Нурланов", "dias@helpmate.kz", studentPassword, "Астана")
      .lastInsertRowid,
  );
  const zarinaId = Number(
    addUser.run("student", "Зарина Алимова", "zarina@helpmate.kz", studentPassword, "Караганда")
      .lastInsertRowid,
  );

  const addProfile = db.prepare(`
    INSERT INTO student_profiles
      (user_id, specialty, university, course, skills, availability, work_format, expected_salary, bio)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  addProfile.run(
    aidanaId,
    "SMM и контент",
    "AlmaU",
    3,
    JSON.stringify(["Canva", "CapCut", "Копирайтинг"]),
    "20 часов в неделю",
    "Гибрид",
    140000,
    "Создаю контент-планы, тексты и короткие видео для социальных сетей.",
  );
  addProfile.run(
    diasId,
    "Frontend-разработка",
    "Astana IT University",
    2,
    JSON.stringify(["React", "HTML", "CSS", "Git"]),
    "15 часов в неделю",
    "Удаленно",
    160000,
    "Верстаю адаптивные интерфейсы и изучаю клиентскую разработку на React.",
  );
  addProfile.run(
    zarinaId,
    "Графический дизайн",
    "Karaganda Buketov University",
    4,
    JSON.stringify(["Figma", "Illustrator", "Canva"]),
    "25 часов в неделю",
    "Гибрид",
    170000,
    "Разрабатываю фирменные материалы и интерфейсы для учебных проектов.",
  );

  const addJob = db.prepare(`
    INSERT INTO jobs
      (employer_id, title, company, city, work_format, employment_type, salary, description, requirements)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const frontendJobId = Number(
    addJob.run(
      employerId,
      "Junior Frontend стажер",
      "Arman Tech",
      "Алматы",
      "Гибрид",
      "Стажировка",
      180000,
      "Помощь команде в разработке интерфейсов образовательной платформы.",
      "Базовые знания React, HTML, CSS и Git. Готовность учиться и работать 20 часов в неделю.",
    ).lastInsertRowid,
  );
  addJob.run(
    employerId,
    "Ассистент маркетолога",
    "Qazaq Digital",
    "Алматы",
    "Гибрид",
    "Частичная занятость",
    160000,
    "Подготовка публикаций, анализ аудитории и помощь с контент-планом.",
    "Грамотный русский язык, Canva и интерес к digital-маркетингу.",
  );
  addJob.run(
    employerId,
    "Помощник веб-дизайнера",
    "Ornek Studio",
    "Астана",
    "Удаленно",
    "Проектная работа",
    150000,
    "Подготовка макетов лендингов и компонентов дизайн-системы.",
    "Figma, аккуратность и портфолио из учебных или личных проектов.",
  );
  addJob.run(
    employerId,
    "Оператор данных",
    "Taza Online",
    "Караганда",
    "Офис",
    "Частичная занятость",
    130000,
    "Проверка карточек товаров и внесение информации в систему.",
    "Внимательность, уверенная работа с таблицами и свободные утренние часы.",
  );

  db.prepare(`
    INSERT INTO applications (job_id, student_id, cover_letter, status)
    VALUES (?, ?, ?, ?)
  `).run(
    frontendJobId,
    diasId,
    "Хочу применить знания React в реальном проекте и готов выполнить тестовое задание.",
    "reviewed",
  );

  const addMessage = db.prepare(
    "INSERT INTO messages (sender_id, receiver_id, text) VALUES (?, ?, ?)",
  );
  addMessage.run(employerId, diasId, "Здравствуйте! Мы посмотрели ваш отклик.");
  addMessage.run(diasId, employerId, "Здравствуйте! Готов ответить на вопросы.");
}
