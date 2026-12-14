import express from 'express';
import { CategoryRepository } from './repositories/categoryRepository.js';
import { OrderStatusRepository } from './repositories/orderStatusRepository.js';
import { ProductRepository } from './repositories/productRepository.js';
import { OrderRepository } from './repositories/orderRepository.js';
import { UserRepository } from './repositories/userRepository.js';
import { OpinionRepository } from './repositories/opinionRepository.js';
import { ProductService } from './services/productService.js';
import { OrderService } from './services/orderService.js';
import { SeoDescriptionService } from './services/seoDescriptionService.js';
import { AuthService } from './services/authService.js';
import { ProductImportService } from './services/productImportService.js';
import { OpinionService } from './services/opinionService.js';
import { LlmClient } from './clients/llmClient.js';
import { config } from './config/env.js';
import { CategoryController } from './controllers/categoryController.js';
import { OrderStatusController } from './controllers/orderStatusController.js';
import { ProductController } from './controllers/productController.js';
import { OrderController } from './controllers/orderController.js';
import { AuthController } from './controllers/authController.js';
import { InitController } from './controllers/initController.js';
import { OpinionController } from './controllers/opinionController.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { createRouter } from './routes/index.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

/**
 * Creates and configures the Express application.
 * @param {import('better-sqlite3').Database} db
 * @param {object} [deps]
 * @param {{ complete: Function }} [deps.llmClient] Language model client (replaceable in tests)
 * @param {string} [deps.jwtSecret] Secret used to sign JWT tokens
 */
export function createApp(db, { llmClient = new LlmClient(config.llm), jwtSecret = config.jwtSecret } = {}) {
  const app = express();
  // Limit larger than the default 100 kB, so that POST /init can receive a JSON file.
  app.use(express.json({ limit: '2mb' }));

  const categoryRepository = new CategoryRepository(db);
  const orderStatusRepository = new OrderStatusRepository(db);
  const productRepository = new ProductRepository(db);
  const orderRepository = new OrderRepository(db);
  const userRepository = new UserRepository(db);
  const opinionRepository = new OpinionRepository(db);

  const productService = new ProductService(productRepository, categoryRepository);
  const orderService = new OrderService(
    orderRepository,
    productRepository,
    orderStatusRepository
  );
  const authService = new AuthService(userRepository, jwtSecret);
  const productImportService = new ProductImportService(productService, productRepository);
  const opinionService = new OpinionService(opinionRepository, orderService);
  const seoDescriptionService = new SeoDescriptionService(productService, llmClient);

  const authController = new AuthController(authService);
  const initController = new InitController(productImportService);
  const opinionController = new OpinionController(opinionService);
  const categoryController = new CategoryController(categoryRepository);
  const orderStatusController = new OrderStatusController(orderStatusRepository);
  const productController = new ProductController(productService, seoDescriptionService);
  const orderController = new OrderController(orderService);

  app.use(
    createRouter({
      authController,
      initController,
      opinionController,
      productController,
      categoryController,
      orderController,
      orderStatusController,
      auth: createAuthMiddleware(authService),
    })
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
