import { createApp } from "../server/app.js";
import { createRemoteDatabase } from "../server/remote-db.js";

let appPromise;

function getApp() {
  if (!appPromise) {
    appPromise = createRemoteDatabase()
      .then((database) => createApp(database))
      .catch((error) => {
        appPromise = null;
        throw error;
      });
  }
  return appPromise;
}

export default async function handler(req, res) {
  if (!process.env.TURSO_DATABASE_URL || !process.env.TURSO_AUTH_TOKEN || !process.env.JWT_SECRET) {
    return res.status(503).json({ code: "DATABASE_NOT_CONFIGURED", error: "Общая база пока не подключена." });
  }

  const url = new URL(req.url, "http://localhost");
  const route = url.searchParams.get("route");
  if (!route) return res.status(404).json({ error: "Маршрут не найден." });
  url.searchParams.delete("route");
  req.url = `/api/${route}${url.search}`;

  try {
    const app = await getApp();
    return app(req, res);
  } catch (error) {
    console.error("HelpMate database connection failed", error);
    return res.status(500).json({ error: "Не удалось подключиться к базе данных." });
  }
}
