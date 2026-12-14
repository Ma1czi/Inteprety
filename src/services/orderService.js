import { StatusCodes } from 'http-status-codes';
import { ORDER_STATUSES, ROLES } from '../db/database.js';
import { ProblemError, validationError, parseId, requireObject } from '../utils/errors.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\+?[\d\s-]{7,20}$/;

// Allowed order status changes. ANULOWANE and ZREALIZOWANE are final states.
const ALLOWED_TRANSITIONS = {
  [ORDER_STATUSES.UNCONFIRMED]: [ORDER_STATUSES.CONFIRMED, ORDER_STATUSES.CANCELLED],
  [ORDER_STATUSES.CONFIRMED]: [ORDER_STATUSES.COMPLETED, ORDER_STATUSES.CANCELLED],
  [ORDER_STATUSES.CANCELLED]: [],
  [ORDER_STATUSES.COMPLETED]: [],
};

export class OrderService {
  constructor(orderRepository, productRepository, orderStatusRepository) {
    this.orderRepository = orderRepository;
    this.productRepository = productRepository;
    this.orderStatusRepository = orderStatusRepository;
  }

  /**
   * Returns orders, optionally filtered by ?status= and ?username=.
   * A client always gets only their own orders.
   */
  getOrders(query, user) {
    const filters = {};
    if (query.status) {
      filters.statusId = parseId(query.status, 'status');
    }
    if (query.username) {
      filters.username = query.username;
    }
    if (user.role === ROLES.CLIENT) {
      filters.username = user.username;
    }
    return this.orderRepository.findAll(filters);
  }

  /** Returns one order. A client cannot see another user's order (403). */
  getOrderById(rawId, user) {
    const id = parseId(rawId);
    const order = this.orderRepository.findById(id);
    if (!order) {
      throw new ProblemError(StatusCodes.NOT_FOUND, `Zamówienie o identyfikatorze ${id} nie istnieje.`);
    }
    if (user.role === ROLES.CLIENT && order.username !== user.username) {
      throw new ProblemError(StatusCodes.FORBIDDEN, 'Brak dostępu do zamówienia innego użytkownika.');
    }
    return order;
  }

  /**
   * Creates an order with its items. The username is set by the controller
   * from the JWT token; unit prices are always taken from the database.
   */
  createOrder(payload, username) {
    requireObject(payload);

    if (typeof payload.email !== 'string' || !EMAIL_REGEX.test(payload.email)) {
      throw validationError('email', 'Podany adres email jest niepoprawny.');
    }
    if (typeof payload.phone !== 'string' || !PHONE_REGEX.test(payload.phone)) {
      throw validationError('phone', 'Podany numer telefonu jest niepoprawny.');
    }
    if (!Array.isArray(payload.items) || payload.items.length === 0) {
      throw validationError('items', 'Zamówienie musi zawierać co najmniej jeden produkt.');
    }

    const items = payload.items.map((item, index) => {
      if (!Number.isInteger(item?.quantity) || item.quantity <= 0) {
        throw validationError(
          `items[${index}].quantity`,
          `Liczba sztuk w pozycji nr ${index + 1} musi być dodatnią liczbą całkowitą.`
        );
      }
      const product = Number.isInteger(item.productId) && this.productRepository.findById(item.productId);
      if (!product) {
        throw validationError(
          `items[${index}].productId`,
          `Produkt o identyfikatorze ${item.productId} nie istnieje.`
        );
      }
      return { productId: product.id, quantity: item.quantity, unitPrice: product.unitPrice };
    });

    const initialStatus = this.orderStatusRepository.findByName(ORDER_STATUSES.UNCONFIRMED);

    return this.orderRepository.createWithItems(
      {
        createdAt: new Date().toISOString(),
        statusId: initialStatus.id,
        username,
        email: payload.email,
        phone: payload.phone,
      },
      items
    );
  }

  updateOrderStatus(rawId, payload) {
    const id = parseId(rawId);
    const order = this.orderRepository.findById(id);
    if (!order) {
      throw new ProblemError(StatusCodes.NOT_FOUND, `Zamówienie o identyfikatorze ${id} nie istnieje.`);
    }
    requireObject(payload);

    const targetStatus =
      Number.isInteger(payload.statusId) && this.orderStatusRepository.findById(payload.statusId);
    if (!targetStatus) {
      throw validationError('statusId', `Stan zamówienia o identyfikatorze ${payload.statusId} nie istnieje.`);
    }

    if (!ALLOWED_TRANSITIONS[order.statusName].includes(targetStatus.name)) {
      throw new ProblemError(
        StatusCodes.CONFLICT,
        `Niedozwolona zmiana stanu zamówienia ze stanu '${order.statusName}' na '${targetStatus.name}'.`
      );
    }

    // The approval date is set by the server when the order becomes ZATWIERDZONE.
    const approvedAt = targetStatus.name === ORDER_STATUSES.CONFIRMED ? new Date().toISOString() : null;
    return this.orderRepository.updateStatus(id, targetStatus.id, approvedAt);
  }
}
