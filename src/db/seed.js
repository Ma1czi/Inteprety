import { config } from '../config/env.js';
import { createDatabase, initDatabase, ORDER_STATUSES } from './database.js';
import { CategoryRepository } from '../repositories/categoryRepository.js';
import { OrderStatusRepository } from '../repositories/orderStatusRepository.js';
import { ProductRepository } from '../repositories/productRepository.js';
import { OrderRepository } from '../repositories/orderRepository.js';

const db = createDatabase(config.dbPath);
initDatabase(db);

const categoryRepo = new CategoryRepository(db);
const statusRepo = new OrderStatusRepository(db);
const productRepo = new ProductRepository(db);
const orderRepo = new OrderRepository(db);

const existingProducts = productRepo.findAll();
if (existingProducts.length === 0) {
  const categories = categoryRepo.findAll();
  const electronics = categories.find((c) => c.name === 'Elektronika') || categories[0];
  const books = categories.find((c) => c.name === 'Książki') || categories[0];
  const sport = categories.find((c) => c.name === 'Sport') || categories[0];

  const laptop = productRepo.create({
    name: 'Laptop Pro 15',
    description: '<p>Wydajny laptop do pracy i nauki.</p>',
    unitPrice: 4299.99,
    unitWeight: 1.65,
    categoryId: electronics.id,
  });

  const book = productRepo.create({
    name: 'Czysty Kod',
    description: '<p>Podręcznik dobrego programowania.</p>',
    unitPrice: 89.5,
    unitWeight: 0.55,
    categoryId: books.id,
  });

  const ball = productRepo.create({
    name: 'Piłka nożna',
    description: '<p>Piłka meczowa rozmiar 5.</p>',
    unitPrice: 129.0,
    unitWeight: 0.43,
    categoryId: sport.id,
  });

  const unconfirmed = statusRepo.findByName(ORDER_STATUSES.UNCONFIRMED);
  orderRepo.createWithItems(
    {
      createdAt: new Date().toISOString(),
      statusId: unconfirmed.id,
      username: 'jan_kowalski',
      email: 'jan.kowalski@example.com',
      phone: '+48 600 700 800',
    },
    [
      { productId: laptop.id, quantity: 1, unitPrice: laptop.unitPrice },
      { productId: book.id, quantity: 2, unitPrice: book.unitPrice },
    ]
  );

  console.log('Dodano przykładowe produkty i zamówienie.');
} else {
  console.log('Baza zawiera już produkty — pominięto seedowanie.');
}

db.close();
