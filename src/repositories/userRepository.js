export class UserRepository {
  /**
   * @param {import('better-sqlite3').Database} db
   */
  constructor(db) {
    this.db = db;
  }

  findByUsername(username) {
    return this.db
      .prepare(`
        SELECT u.id, u.username, u.password_hash AS passwordHash, r.name AS role
        FROM users u
        JOIN roles r ON r.id = u.role_id
        WHERE u.username = ?
      `)
      .get(username);
  }

  /**
   * Creates a user with the given role name. Returns the user without the password hash.
   */
  create({ username, passwordHash, role }) {
    const result = this.db
      .prepare(`
        INSERT INTO users (username, password_hash, role_id)
        VALUES (?, ?, (SELECT id FROM roles WHERE name = ?))
      `)
      .run(username, passwordHash, role);
    return { id: Number(result.lastInsertRowid), username, role };
  }
}
