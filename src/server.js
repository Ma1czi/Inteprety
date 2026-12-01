import { config } from './config/env.js';
import { createDatabase, initDatabase } from './db/database.js';
import { createApp } from './app.js';

const db = createDatabase(config.dbPath);
initDatabase(db);

const app = createApp(db);

app.listen(config.port, () => {
  console.log(`Serwer działa na porcie ${config.port}`);
});
