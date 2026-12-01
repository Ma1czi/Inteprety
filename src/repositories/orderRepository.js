export class OrderRepository {
  /**
   * @param {import('better-sqlite3').Database} db
   */
  constructor(db) {
    this.db = db;
  }

  /**
   * Finds orders with optional filtering by statusId and/or username.
   * @param {{ statusId?: number, username?: string }} [filters]
   */
  findAll(filters = {}) {
    const conditions = [];
    const params = [];

    if (filters.statusId !== undefined) {
      conditions.push('o.status_id = ?');
      params.push(filters.statusId);
    }

    if (filters.username !== undefined) {
      conditions.push('o.username = ?');
      params.push(filters.username);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const orders = this.db
      .prepare(`
        SELECT o.id, o.created_at AS createdAt, o.approved_at AS approvedAt,
               o.status_id AS statusId, s.name AS statusName,
               o.username, o.email, o.phone
        FROM orders o
        JOIN order_statuses s ON o.status_id = s.id
        ${whereClause}
        ORDER BY o.id
      `)
      .all(...params);

    if (orders.length === 0) {
      return [];
    }

    const itemsStmt = this.db.prepare(`
      SELECT oi.id, oi.order_id AS orderId, oi.product_id AS productId,
             p.name AS productName, oi.quantity, oi.unit_price AS unitPrice
      FROM order_items oi
      JOIN products p ON oi.product_id = p.id
      WHERE oi.order_id = ?
      ORDER BY oi.id
    `);

    return orders.map((order) => ({
      ...order,
      items: itemsStmt.all(order.id),
    }));
  }

  findById(id) {
    const order = this.db
      .prepare(`
        SELECT o.id, o.created_at AS createdAt, o.approved_at AS approvedAt,
               o.status_id AS statusId, s.name AS statusName,
               o.username, o.email, o.phone
        FROM orders o
        JOIN order_statuses s ON o.status_id = s.id
        WHERE o.id = ?
      `)
      .get(id);

    if (!order) {
      return null;
    }

    const items = this.db
      .prepare(`
        SELECT oi.id, oi.order_id AS orderId, oi.product_id AS productId,
               p.name AS productName, oi.quantity, oi.unit_price AS unitPrice
        FROM order_items oi
        JOIN products p ON oi.product_id = p.id
        WHERE oi.order_id = ?
        ORDER BY oi.id
      `)
      .all(id);

    return { ...order, items };
  }

  /**
   * Atomically creates an order and all its items inside a transaction.
   * @param {object} orderData
   * @param {Array<{ productId: number, quantity: number, unitPrice: number }>} items
   */
  createWithItems({ createdAt, statusId, username, email, phone }, items) {
    const insertOrder = this.db.prepare(`
      INSERT INTO orders (created_at, approved_at, status_id, username, email, phone)
      VALUES (?, NULL, ?, ?, ?, ?)
    `);

    const insertItem = this.db.prepare(`
      INSERT INTO order_items (order_id, product_id, quantity, unit_price)
      VALUES (?, ?, ?, ?)
    `);

    const createTx = this.db.transaction(() => {
      const orderResult = insertOrder.run(createdAt, statusId, username, email, phone);
      const orderId = orderResult.lastInsertRowid;

      for (const item of items) {
        insertItem.run(orderId, item.productId, item.quantity, item.unitPrice);
      }

      return orderId;
    });

    const newOrderId = createTx();
    return this.findById(newOrderId);
  }

  updateStatus(id, statusId, approvedAt) {
    this.db
      .prepare(`
        UPDATE orders
        SET status_id = ?, approved_at = COALESCE(?, approved_at)
        WHERE id = ?
      `)
      .run(statusId, approvedAt ?? null, id);

    return this.findById(id);
  }
}
