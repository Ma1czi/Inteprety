import { config } from './config/env.js';
import { createDatabase, initDatabase } from './db/database.js';
import { createApp } from './app.js';

const db = createDatabase(config.dbPath);
initDatabase(db);

let app;
try {
  app = createApp(db);
} catch (err) {
  console.error(`Nie można uruchomić serwera: ${err.message}`);
  process.exit(1);
}

app.listen(config.port, () => {
  console.log(`Serwer działa na porcie ${config.port}`);
});
