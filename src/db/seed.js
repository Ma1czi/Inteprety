// Initializes the database (tables, categories, order statuses, roles) and creates demo accounts.
// Products can then be added with POST /init (e.g. examples/products.csv).
import { config } from '../config/env.js';
import { createDatabase, initDatabase, ROLES } from './database.js';
import { UserRepository } from '../repositories/userRepository.js';
import { hashPassword } from '../services/authService.js';

const db = createDatabase(config.dbPath);
initDatabase(db);
const userRepository = new UserRepository(db);

// Passwords come from .env, never from the repository.
const DEMO_USERS = [
  { username: 'pracownik', role: ROLES.EMPLOYEE, password: process.env.SEED_EMPLOYEE_PASSWORD },
  { username: 'jan_kowalski', role: ROLES.CLIENT, password: process.env.SEED_CLIENT_PASSWORD },
];

for (const { username, role, password } of DEMO_USERS) {
  if (userRepository.findByUsername(username)) {
    console.log(`Użytkownik '${username}' już istnieje.`);
  } else if (!password) {
    console.log(`Nie utworzono użytkownika '${username}': brak hasła w .env.`);
  } else {
    userRepository.create({ username, passwordHash: await hashPassword(password), role });
    console.log(`Utworzono użytkownika '${username}' (${role}).`);
  }
}

db.close();
