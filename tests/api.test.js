import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { StatusCodes } from 'http-status-codes';
import { createDatabase, initDatabase, ORDER_STATUSES } from '../src/db/database.js';
import { createApp } from '../src/app.js';

describe('Sklep internetowy API', () => {
  let db;
  let server;
  let baseUrl;
  let categories;
  let statuses;

  before(async () => {
    db = createDatabase(':memory:');
    initDatabase(db);
    const app = createApp(db);

    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });

    const catRes = await fetch(`${baseUrl}/categories`);
    categories = await catRes.json();

    const statusRes = await fetch(`${baseUrl}/order-statuses`);
    statuses = await statusRes.json();
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });

  it('1. Poprawne dodanie produktu (POST /products)', async () => {
    const res = await fetch(`${baseUrl}/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Słuchawki bezprzewodowe',
        description: '<p>Dobra jakość dźwięku</p>',
        unitPrice: 299.99,
        unitWeight: 0.25,
        categoryId: categories[0].id,
      }),
    });

    assert.equal(res.status, StatusCodes.CREATED);
    const body = await res.json();
    assert.ok(Number.isInteger(body.id));
    assert.equal(body.name, 'Słuchawki bezprzewodowe');
    assert.equal(body.unitPrice, 299.99);
    assert.equal(body.unitWeight, 0.25);
    assert.equal(body.categoryId, categories[0].id);
  });

  it('2. Odrzucenie próby dodania produktu z niepoprawnymi danymi', async () => {
    const res = await fetch(`${baseUrl}/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Błędny produkt',
        description: 'Opis',
        unitPrice: -10,
        unitWeight: 1.0,
        categoryId: categories[0].id,
      }),
    });

    assert.equal(res.status, StatusCodes.UNPROCESSABLE_ENTITY);
    const body = await res.json();
    assert.equal(body.status, StatusCodes.UNPROCESSABLE_ENTITY);
    assert.equal(body.field, 'unitPrice');
    assert.ok(body.detail);
  });

  it('3. Poprawne utworzenie zamówienia z co najmniej dwoma różnymi produktami', async () => {
    const p1Res = await fetch(`${baseUrl}/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Myszka',
        description: 'Mysz optyczna',
        unitPrice: 100.0,
        unitWeight: 0.1,
        categoryId: categories[0].id,
      }),
    });
    const p1 = await p1Res.json();

    const p2Res = await fetch(`${baseUrl}/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Klawiatura',
        description: 'Klawiatura mechaniczna',
        unitPrice: 250.0,
        unitWeight: 0.8,
        categoryId: categories[0].id,
      }),
    });
    const p2 = await p2Res.json();

    const orderRes = await fetch(`${baseUrl}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'anna_nowak',
        email: 'anna.nowak@example.com',
        phone: '+48 500 600 700',
        items: [
          { productId: p1.id, quantity: 2 },
          { productId: p2.id, quantity: 1 },
        ],
      }),
    });

    assert.equal(orderRes.status, StatusCodes.CREATED);
    const order = await orderRes.json();
    assert.equal(order.username, 'anna_nowak');
    const unconfirmedStatus = statuses.find(
      (s) => s.name === ORDER_STATUSES.UNCONFIRMED
    );
    assert.equal(order.statusId, unconfirmedStatus.id);
    assert.equal(order.approvedAt, null);
    assert.equal(order.items.length, 2);
    assert.equal(order.items[0].unitPrice, 100.0);
    assert.equal(order.items[1].unitPrice, 250.0);
  });

  it('4. Odrzucenie próby utworzenia zamówienia z nieistniejącym produktem', async () => {
    const res = await fetch(`${baseUrl}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'anna_nowak',
        email: 'anna.nowak@example.com',
        phone: '+48 500 600 700',
        items: [{ productId: 999999, quantity: 1 }],
      }),
    });

    assert.equal(res.status, StatusCodes.UNPROCESSABLE_ENTITY);
    const body = await res.json();
    assert.equal(body.status, StatusCodes.UNPROCESSABLE_ENTITY);
    assert.ok(body.detail);
  });

  it('5. Odrzucenie niedozwolonej zmiany stanu zamówienia', async () => {
    const pRes = await fetch(`${baseUrl}/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Monitor',
        description: 'Monitor 27 cali',
        unitPrice: 900.0,
        unitWeight: 4.5,
        categoryId: categories[0].id,
      }),
    });
    const product = await pRes.json();

    const oRes = await fetch(`${baseUrl}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'marek',
        email: 'marek@example.com',
        phone: '123456789',
        items: [{ productId: product.id, quantity: 1 }],
      }),
    });
    const order = await oRes.json();

    const completedStatus = statuses.find(
      (s) => s.name === ORDER_STATUSES.COMPLETED
    );

    // NIEZATWIERDZONE -> ZREALIZOWANE is not allowed
    const invalidRes = await fetch(`${baseUrl}/orders/${order.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ statusId: completedStatus.id }),
    });

    assert.equal(invalidRes.status, StatusCodes.CONFLICT);
    const errBody = await invalidRes.json();
    assert.equal(errBody.status, StatusCodes.CONFLICT);
  });

  it('6. Zmiana ceny produktu nie wpływa na wartość istniejącego zamówienia', async () => {
    const pRes = await fetch(`${baseUrl}/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Dysk SSD',
        description: 'Dysk 1TB',
        unitPrice: 300.0,
        unitWeight: 0.05,
        categoryId: categories[0].id,
      }),
    });
    const product = await pRes.json();

    const oRes = await fetch(`${baseUrl}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'piotr',
        email: 'piotr@example.com',
        phone: '987654321',
        items: [{ productId: product.id, quantity: 2 }],
      }),
    });
    const order = await oRes.json();
    assert.equal(order.items[0].unitPrice, 300.0);

    // Update product price
    const patchRes = await fetch(`${baseUrl}/products/${product.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ unitPrice: 450.0 }),
    });
    assert.equal(patchRes.status, StatusCodes.OK);

    // Fetch order again and verify price is still 300.0
    const getOrderRes = await fetch(`${baseUrl}/orders/${order.id}`);
    assert.equal(getOrderRes.status, StatusCodes.OK);
    const fetchedOrder = await getOrderRes.json();
    assert.equal(fetchedOrder.items[0].unitPrice, 300.0);
  });
});
