import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

export const ORDER_STATUSES = {
  UNCONFIRMED: 'NIEZATWIERDZONE',
  CONFIRMED: 'ZATWIERDZONE',
  CANCELLED: 'ANULOWANE',
  COMPLETED: 'ZREALIZOWANE',
};

export const ROLES = {
  CLIENT: 'KLIENT',
  EMPLOYEE: 'PRACOWNIK',
};

const DEFAULT_ROLES = [ROLES.CLIENT, ROLES.EMPLOYEE];

const DEFAULT_CATEGORIES = [
  'Elektronika',
  'Książki',
  'Odzież',
  'Dom i ogród',
  'Sport',
];

const DEFAULT_STATUSES = [
  ORDER_STATUSES.UNCONFIRMED,
  ORDER_STATUSES.CONFIRMED,
  ORDER_STATUSES.CANCELLED,
  ORDER_STATUSES.COMPLETED,
];

/**
 * Opens a SQLite database connection, ensures directory exists, and enables foreign keys.
 * @param {string} dbPath Path to SQLite file or ':memory:'
 * @returns {import('better-sqlite3').Database}
 */
export function createDatabase(dbPath) {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  return db;
}

/**
 * Creates database tables if they do not exist and seeds dictionary tables.
 * @param {import('better-sqlite3').Database} db
 */
export function initDatabase(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS order_statuses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      unit_price REAL NOT NULL CHECK (unit_price > 0),
      unit_weight REAL NOT NULL CHECK (unit_weight > 0),
      category_id INTEGER NOT NULL,
      FOREIGN KEY (category_id) REFERENCES categories(id)
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at TEXT NOT NULL,
      approved_at TEXT,
      status_id INTEGER NOT NULL,
      username TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      FOREIGN KEY (status_id) REFERENCES order_statuses(id)
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      unit_price REAL NOT NULL CHECK (unit_price > 0),
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id)
    );

    CREATE TABLE IF NOT EXISTS roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role_id INTEGER NOT NULL,
      FOREIGN KEY (role_id) REFERENCES roles(id)
    );

    CREATE TABLE IF NOT EXISTS opinions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL UNIQUE,
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      content TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );
  `);

  seedDictionaries(db);
}

/**
 * Seeds predefined categories, order statuses and user roles.
 * @param {import('better-sqlite3').Database} db
 */
export function seedDictionaries(db) {
  const insertCategory = db.prepare('INSERT OR IGNORE INTO categories (name) VALUES (?)');
  const insertStatus = db.prepare('INSERT OR IGNORE INTO order_statuses (name) VALUES (?)');
  const insertRole = db.prepare('INSERT OR IGNORE INTO roles (name) VALUES (?)');

  const runSeed = db.transaction(() => {
    for (const name of DEFAULT_CATEGORIES) {
      insertCategory.run(name);
    }
    for (const name of DEFAULT_STATUSES) {
      insertStatus.run(name);
    }
    for (const name of DEFAULT_ROLES) {
      insertRole.run(name);
    }
  });

  runSeed();
}
