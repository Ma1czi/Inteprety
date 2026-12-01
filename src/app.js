import express from 'express';
import { CategoryRepository } from './repositories/categoryRepository.js';
import { OrderStatusRepository } from './repositories/orderStatusRepository.js';
import { ProductRepository } from './repositories/productRepository.js';
import { OrderRepository } from './repositories/orderRepository.js';
import { ProductService } from './services/productService.js';
import { OrderService } from './services/orderService.js';
import { CategoryController } from './controllers/categoryController.js';
import { OrderStatusController } from './controllers/orderStatusController.js';
import { ProductController } from './controllers/productController.js';
import { OrderController } from './controllers/orderController.js';
import { createRouter } from './routes/index.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

/**
 * Creates and configures the Express application.
 * @param {import('better-sqlite3').Database} db
 */
export function createApp(db) {
  const app = express();
  app.use(express.json());

  const categoryRepository = new CategoryRepository(db);
  const orderStatusRepository = new OrderStatusRepository(db);
  const productRepository = new ProductRepository(db);
  const orderRepository = new OrderRepository(db);

  const productService = new ProductService(productRepository, categoryRepository);
  const orderService = new OrderService(
    orderRepository,
    productRepository,
    orderStatusRepository
  );

  const categoryController = new CategoryController(categoryRepository);
  const orderStatusController = new OrderStatusController(orderStatusRepository);
  const productController = new ProductController(productService);
  const orderController = new OrderController(orderService);

  app.use(
    createRouter({
      productController,
      categoryController,
      orderController,
      orderStatusController,
    })
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
