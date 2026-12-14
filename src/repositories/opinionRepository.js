const OPINION_SELECT = `
  SELECT id, order_id AS orderId, rating, content, created_at AS createdAt
  FROM opinions
`;

export class OpinionRepository {
  /**
   * @param {import('better-sqlite3').Database} db
   */
  constructor(db) {
    this.db = db;
  }

  findByOrderId(orderId) {
    return this.db.prepare(`${OPINION_SELECT} WHERE order_id = ?`).get(orderId);
  }

  create({ orderId, rating, content, createdAt }) {
    this.db
      .prepare('INSERT INTO opinions (order_id, rating, content, created_at) VALUES (?, ?, ?, ?)')
      .run(orderId, rating, content, createdAt);
    return this.findByOrderId(orderId);
  }
}
