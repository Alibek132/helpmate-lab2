import { createClient } from "@libsql/client/web";
import { schemaSql, schemaAdditions, schemaIndexes } from "./schema.js";

// Адаптер оставляет те же методы get/all/run, что и локальная SQLite.
export async function createRemoteDatabase() {
  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;
  if (!url || !authToken) throw new Error("Turso database is not configured");

  const client = createClient({ url, authToken });
  for (const statement of schemaSql.split(";").map((part) => part.trim()).filter(Boolean)) {
    await client.execute(statement);
  }
  for (const [table, column, definition] of schemaAdditions) {
    const columns = await client.execute(`PRAGMA table_info(${table})`);
    if (!columns.rows.some((item) => item.name === column)) {
      try {
        await client.execute(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
      } catch (error) {
        // Другая серверная функция могла добавить поле одновременно.
        if (!String(error).includes("duplicate column name")) throw error;
      }
    }
  }
  for (const statement of schemaIndexes) await client.execute(statement);

  return {
    prepare(sql) {
      const execute = (...args) => client.execute({ sql, args });
      return {
        async get(...args) {
          const result = await execute(...args);
          return result.rows[0] ? { ...result.rows[0] } : undefined;
        },
        async all(...args) {
          const result = await execute(...args);
          return result.rows.map((row) => ({ ...row }));
        },
        async run(...args) {
          const result = await execute(...args);
          return { lastInsertRowid: result.lastInsertRowid, changes: result.rowsAffected };
        },
      };
    },
    close: () => client.close(),
  };
}
