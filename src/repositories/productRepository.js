export class ProductRepository {
  /**
   * @param {import('better-sqlite3').Database} db
   */
  constructor(db) {
    this.db = db;
  }

  findAll() {
    return this.db
      .prepare(`
        SELECT p.id, p.name, p.description, p.unit_price AS unitPrice,
               p.unit_weight AS unitWeight, p.category_id AS categoryId,
               c.name AS categoryName
        FROM products p
        JOIN categories c ON c.id = p.category_id
        ORDER BY p.id
      `)
      .all();
  }

  findById(id) {
    return this.db
      .prepare(`
        SELECT p.id, p.name, p.description, p.unit_price AS unitPrice,
               p.unit_weight AS unitWeight, p.category_id AS categoryId,
               c.name AS categoryName
        FROM products p
        JOIN categories c ON c.id = p.category_id
        WHERE p.id = ?
      `)
      .get(id);
  }

  create({ name, description, unitPrice, unitWeight, categoryId }) {
    const result = this.db
      .prepare(`
        INSERT INTO products (name, description, unit_price, unit_weight, category_id)
        VALUES (?, ?, ?, ?, ?)
      `)
      .run(name, description, unitPrice, unitWeight, categoryId);
    return this.findById(result.lastInsertRowid);
  }

  count() {
    return this.db.prepare('SELECT COUNT(*) AS count FROM products').get().count;
  }

  /** Inserts many products in one transaction: either all are saved or none. */
  createMany(products) {
    const insert = this.db.prepare(`
      INSERT INTO products (name, description, unit_price, unit_weight, category_id)
      VALUES (?, ?, ?, ?, ?)
    `);
    const insertAll = this.db.transaction(() => {
      for (const p of products) {
        insert.run(p.name, p.description, p.unitPrice, p.unitWeight, p.categoryId);
      }
    });
    insertAll();
  }

  update(id, fields) {
    const columnMap = {
      name: 'name',
      description: 'description',
      unitPrice: 'unit_price',
      unitWeight: 'unit_weight',
      categoryId: 'category_id',
    };

    const setClauses = [];
    const values = [];

    for (const [key, col] of Object.entries(columnMap)) {
      if (fields[key] !== undefined) {
        setClauses.push(`${col} = ?`);
        values.push(fields[key]);
      }
    }

    if (setClauses.length === 0) {
      return this.findById(id);
    }

    values.push(id);
    this.db
      .prepare(`UPDATE products SET ${setClauses.join(', ')} WHERE id = ?`)
      .run(...values);

    return this.findById(id);
  }
}
