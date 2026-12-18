// Схема таблиц одинаковая для локальной и общей базы.
export const schemaSql = `
    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      guest_delete_hash TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      seed_key TEXT,
      role TEXT NOT NULL CHECK (role IN ('student', 'employer', 'other')),
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL,
      improvements TEXT NOT NULL DEFAULT '',
      task TEXT,
      device TEXT,
      task_success TEXT,
      difficulties TEXT NOT NULL DEFAULT '',
      liked TEXT NOT NULL DEFAULT '',
      findability INTEGER CHECK (findability BETWEEN 1 AND 5),
      clarity INTEGER CHECK (clarity BETWEEN 1 AND 5),
      device_ease INTEGER CHECK (device_ease BETWEEN 1 AND 5),
      search_ease INTEGER CHECK (search_ease BETWEEN 1 AND 5),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      role TEXT NOT NULL CHECK (role IN ('student', 'employer')),
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      avatar_image TEXT,
      city TEXT NOT NULL DEFAULT 'Алматы',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employer_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      company TEXT NOT NULL,
      city TEXT NOT NULL,
      work_format TEXT NOT NULL,
      employment_type TEXT NOT NULL,
      salary INTEGER NOT NULL CHECK (salary >= 0),
      description TEXT NOT NULL,
      requirements TEXT NOT NULL,
      photo_image TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      seed_key TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (employer_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS student_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      specialty TEXT NOT NULL,
      university TEXT NOT NULL,
      course INTEGER NOT NULL CHECK (course BETWEEN 1 AND 6),
      skills TEXT NOT NULL,
      availability TEXT NOT NULL,
      work_format TEXT NOT NULL,
      expected_salary INTEGER NOT NULL CHECK (expected_salary >= 0),
      bio TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_id INTEGER NOT NULL,
      student_id INTEGER NOT NULL,
      cover_letter TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new'
        CHECK (status IN ('new', 'reviewed', 'interview', 'accepted', 'rejected')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (job_id, student_id),
      FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id INTEGER NOT NULL,
      receiver_id INTEGER NOT NULL,
      text TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `;

// Поля добавляются и в уже существующие базы без потери записей.
export const schemaAdditions = [
  ["users", "avatar_image", "TEXT"],
  ["jobs", "photo_image", "TEXT"],
  ["jobs", "is_demo", "INTEGER NOT NULL DEFAULT 0"],
  ["jobs", "seed_key", "TEXT"],
  ["reviews", "user_id", "INTEGER REFERENCES users(id) ON DELETE SET NULL"],
  ["reviews", "guest_delete_hash", "TEXT"],
  ["reviews", "is_demo", "INTEGER NOT NULL DEFAULT 0"],
  ["reviews", "seed_key", "TEXT"],
];

export const schemaIndexes = [
  "CREATE UNIQUE INDEX IF NOT EXISTS jobs_seed_key_unique ON jobs(seed_key)",
  "CREATE UNIQUE INDEX IF NOT EXISTS reviews_seed_key_unique ON reviews(seed_key)",
];
