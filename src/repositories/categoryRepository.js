export class CategoryRepository {
  /**
   * @param {import('better-sqlite3').Database} db
   */
  constructor(db) {
    this.db = db;
  }

  findAll() {
    return this.db.prepare('SELECT id, name FROM categories ORDER BY id').all();
  }

  findById(id) {
    return this.db.prepare('SELECT id, name FROM categories WHERE id = ?').get(id);
  }
}
