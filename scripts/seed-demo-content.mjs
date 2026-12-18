import { createRemoteDatabase } from "../server/remote-db.js";
import { seedDemoContent } from "../server/seed-demo-content.js";

const db = await createRemoteDatabase();
try { console.log("Демонстрационный каталог готов", await seedDemoContent(db)); }
finally { db.close(); }
