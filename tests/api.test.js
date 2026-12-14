// Required API tests (section 7). They send real HTTP requests to the application
// running on a separate in-memory database, so they do not depend on manually entered data.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { StatusCodes } from 'http-status-codes';
import { createDatabase, initDatabase, ROLES } from '../src/db/database.js';
import { createApp } from '../src/app.js';
import { UserRepository } from '../src/repositories/userRepository.js';
import { hashPassword } from '../src/services/authService.js';

describe('Sklep internetowy API', () => {
  let db;
  let server;
  let baseUrl;
  let employeeToken;
  let clientToken;

  /** Sends a JSON request with a Bearer token. */
  const request = (method, path, token, body) =>
    fetch(`${baseUrl}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  /** Creates a user in the test database and logs in through POST /login. */
  const createUserAndLogin = async (username, role) => {
    const password = 'haslo-testowe';
    new UserRepository(db).create({ username, passwordHash: await hashPassword(password), role });
    const res = await request('POST', '/login', null, { username, password });
    return (await res.json()).token;
  };

  const createProduct = async (name, unitPrice) => {
    const res = await request('POST', '/products', employeeToken, {
      name,
      description: '<p>Opis</p>',
      unitPrice,
      unitWeight: 1,
      categoryId: 1,
    });
    return res.json();
  };

  const createOrder = (items) =>
    request('POST', '/orders', clientToken, { email: 'jan@example.com', phone: '600700800', items });

  before(async () => {
    db = createDatabase(':memory:');
    initDatabase(db);
    const app = createApp(db, { jwtSecret: 'test-secret' });
    server = await new Promise((resolve) => {
      const s = app.listen(0, () => resolve(s));
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    employeeToken = await createUserAndLogin('pracownik', ROLES.EMPLOYEE);
    clientToken = await createUserAndLogin('klient', ROLES.CLIENT);
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });

  it('1. Poprawne dodanie produktu', async () => {
    const res = await request('POST', '/products', employeeToken, {
      name: 'Słuchawki',
      description: '<p>Dobra jakość dźwięku</p>',
      unitPrice: 299.99,
      unitWeight: 0.25,
      categoryId: 1,
    });

    assert.equal(res.status, StatusCodes.CREATED);
    const product = await res.json();
    assert.ok(Number.isInteger(product.id));
    assert.equal(product.name, 'Słuchawki');
    assert.equal(product.unitPrice, 299.99);
    assert.equal(product.categoryId, 1);
  });

  it('2. Odrzucenie próby dodania produktu z niepoprawnymi danymi', async () => {
    const res = await request('POST', '/products', employeeToken, {
      name: 'Błędny produkt',
      description: 'Opis',
      unitPrice: -10,
      unitWeight: 1,
      categoryId: 1,
    });

    assert.equal(res.status, StatusCodes.UNPROCESSABLE_ENTITY);
    const problem = await res.json();
    assert.equal(problem.field, 'unitPrice');
    assert.match(problem.detail, /Cena jednostkowa produktu/);
  });

  it('3. Poprawne utworzenie zamówienia z co najmniej dwoma różnymi produktami', async () => {
    const mouse = await createProduct('Mysz', 100);
    const keyboard = await createProduct('Klawiatura', 250);

    const res = await createOrder([
      { productId: mouse.id, quantity: 2 },
      { productId: keyboard.id, quantity: 1 },
    ]);

    assert.equal(res.status, StatusCodes.CREATED);
    const order = await res.json();
    assert.equal(order.username, 'klient');
    assert.equal(order.statusName, 'NIEZATWIERDZONE');
    assert.equal(order.approvedAt, null);
    assert.equal(order.items.length, 2);
    assert.deepEqual(
      order.items.map((i) => [i.productId, i.quantity, i.unitPrice]),
      [
        [mouse.id, 2, 100],
        [keyboard.id, 1, 250],
      ]
    );
    assert.equal(order.totalPrice, 450);
  });

  it('4. Odrzucenie próby utworzenia zamówienia z nieistniejącym produktem', async () => {
    const res = await createOrder([{ productId: 999999, quantity: 1 }]);

    assert.equal(res.status, StatusCodes.UNPROCESSABLE_ENTITY);
    const problem = await res.json();
    assert.equal(problem.field, 'items[0].productId');
    assert.match(problem.detail, /999999/);
  });

  it('5. Odrzucenie niedozwolonej zmiany stanu zamówienia', async () => {
    const product = await createProduct('Monitor', 900);
    const order = await (await createOrder([{ productId: product.id, quantity: 1 }])).json();

    // NIEZATWIERDZONE -> ZREALIZOWANE (statusId 4) is not allowed.
    const res = await request('PATCH', `/orders/${order.id}/status`, employeeToken, { statusId: 4 });

    assert.equal(res.status, StatusCodes.CONFLICT);
    assert.match((await res.json()).detail, /NIEZATWIERDZONE.*ZREALIZOWANE/);

    const after = await (await request('GET', `/orders/${order.id}`, employeeToken)).json();
    assert.equal(after.statusName, 'NIEZATWIERDZONE');
  });

  it('6. Zmiana ceny produktu nie wpływa na wartość istniejącego zamówienia', async () => {
    const product = await createProduct('Dysk SSD', 300);
    const order = await (await createOrder([{ productId: product.id, quantity: 2 }])).json();
    assert.equal(order.totalPrice, 600);

    const patchRes = await request('PATCH', `/products/${product.id}`, employeeToken, { unitPrice: 450 });
    assert.equal(patchRes.status, StatusCodes.OK);
    assert.equal((await patchRes.json()).unitPrice, 450);

    const after = await (await request('GET', `/orders/${order.id}`, employeeToken)).json();
    assert.equal(after.items[0].unitPrice, 300);
    assert.equal(after.totalPrice, 600);
  });
});
