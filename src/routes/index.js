import { Router } from 'express';

export function createRouter({
  productController,
  categoryController,
  orderController,
  orderStatusController,
}) {
  const router = Router();

  router.get('/products', productController.getAll);
  router.get('/products/:id', productController.getById);
  router.post('/products', productController.create);
  router.patch('/products/:id', productController.update);

  router.get('/categories', categoryController.getAll);

  router.get('/orders', orderController.getAll);
  router.get('/orders/:id', orderController.getById);
  router.post('/orders', orderController.create);
  router.patch('/orders/:id/status', orderController.updateStatus);

  router.get('/order-statuses', orderStatusController.getAll);

  return router;
}
