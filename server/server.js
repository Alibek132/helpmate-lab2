import { pathToFileURL } from "node:url";
import { createApp } from "./app.js";
import { createDatabase } from "./db.js";

const isMainModule = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  const port = Number(process.env.PORT || 3001);
  const database = createDatabase();
  const app = createApp(database);

  const server = app.listen(port, () => {
    console.log(`HelpMate API запущен: http://localhost:${port}/api/health`);
  });

  const stop = () => {
    server.close(() => {
      database.close();
      process.exit(0);
    });
  };

  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

export { createApp, createDatabase };
