export class OrderStatusRepository {
  /**
   * @param {import('better-sqlite3').Database} db
   */
  constructor(db) {
    this.db = db;
  }

  findAll() {
    return this.db.prepare('SELECT id, name FROM order_statuses ORDER BY id').all();
  }

  findById(id) {
    return this.db.prepare('SELECT id, name FROM order_statuses WHERE id = ?').get(id);
  }

  findByName(name) {
    return this.db.prepare('SELECT id, name FROM order_statuses WHERE name = ?').get(name);
  }
}
