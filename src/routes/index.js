import express, { Router } from 'express';
import { ROLES } from '../db/database.js';

/**
 * Access rules:
 * - not logged in: product, category and order status lists;
 * - KLIENT: placing orders, viewing own orders, adding opinions to own orders;
 * - PRACOWNIK: managing products, viewing all orders and opinions, changing order status.
 */
export function createRouter({
  authController,
  initController,
  opinionController,
  productController,
  categoryController,
  orderController,
  orderStatusController,
  auth: { authenticate, authorize },
}) {
  const router = Router();
  const employeeOnly = [authenticate, authorize(ROLES.EMPLOYEE)];
  const clientOnly = [authenticate, authorize(ROLES.CLIENT)];
  const loggedIn = [authenticate];

  router.post('/login', authController.login);

  router.get('/products', productController.getAll);
  router.get('/products/:id', productController.getById);
  router.post('/products', employeeOnly, productController.create);
  router.patch('/products/:id', employeeOnly, productController.update);
  router.post('/products/:id/seo-description', employeeOnly, productController.generateSeoDescription);

  // CSV data is read as text; JSON is parsed by express.json() in app.js.
  router.post('/init', employeeOnly, express.text({ type: 'text/csv', limit: '2mb' }), initController.init);

  router.get('/categories', categoryController.getAll);
  router.get('/order-statuses', orderStatusController.getAll);

  // A client gets only their own orders (checked in OrderService).
  router.get('/orders', loggedIn, orderController.getAll);
  router.get('/orders/:id', loggedIn, orderController.getById);
  router.post('/orders', clientOnly, orderController.create);
  router.patch('/orders/:id/status', employeeOnly, orderController.updateStatus);

  router.get('/orders/:id/opinions', loggedIn, opinionController.get);
  router.post('/orders/:id/opinions', clientOnly, opinionController.create);

  return router;
}
