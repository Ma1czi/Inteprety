import { StatusCodes } from 'http-status-codes';
import { ORDER_STATUSES } from '../db/database.js';
import { ProblemError } from '../utils/errors.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\+?[\d\s\-()]{7,20}$/;

const ALLOWED_TRANSITIONS = {
  [ORDER_STATUSES.UNCONFIRMED]: [ORDER_STATUSES.CONFIRMED, ORDER_STATUSES.CANCELLED],
  [ORDER_STATUSES.CONFIRMED]: [ORDER_STATUSES.COMPLETED, ORDER_STATUSES.CANCELLED],
  [ORDER_STATUSES.CANCELLED]: [],
  [ORDER_STATUSES.COMPLETED]: [],
};

function parsePositiveInt(value, fieldName) {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw new ProblemError(
      StatusCodes.BAD_REQUEST,
      `Parametr '${fieldName}' musi być dodatnią liczbą całkowitą.`,
      { field: fieldName }
    );
  }
  return num;
}

export class OrderService {
  constructor(orderRepository, productRepository, orderStatusRepository) {
    this.orderRepository = orderRepository;
    this.productRepository = productRepository;
    this.orderStatusRepository = orderStatusRepository;
  }

  getOrders(query = {}) {
    const filters = {};

    if (query.status !== undefined && query.status !== '') {
      filters.statusId = parsePositiveInt(query.status, 'status');
    }

    if (query.username !== undefined && query.username !== '') {
      filters.username = String(query.username).trim();
    }

    return this.orderRepository.findAll(filters);
  }

  getOrderById(rawId) {
    const id = parsePositiveInt(rawId, 'id');
    const order = this.orderRepository.findById(id);
    if (!order) {
      throw new ProblemError(
        StatusCodes.NOT_FOUND,
        `Zamówienie o identyfikatorze ${id} nie istnieje.`
      );
    }
    return order;
  }

  createOrder(payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new ProblemError(
        StatusCodes.BAD_REQUEST,
        'Ciało żądania musi być obiektem JSON.'
      );
    }

    if (typeof payload.username !== 'string' || payload.username.trim().length === 0) {
      throw new ProblemError(
        StatusCodes.UNPROCESSABLE_ENTITY,
        'Nazwa użytkownika nie może być pusta.',
        { field: 'username' }
      );
    }
    const username = payload.username.trim();

    if (
      typeof payload.email !== 'string' ||
      !EMAIL_REGEX.test(payload.email.trim())
    ) {
      throw new ProblemError(
        StatusCodes.UNPROCESSABLE_ENTITY,
        'Podany adres email jest niepoprawny.',
        { field: 'email' }
      );
    }
    const email = payload.email.trim();

    if (
      typeof payload.phone !== 'string' ||
      !PHONE_REGEX.test(payload.phone.trim()) ||
      payload.phone.replace(/\D/g, '').length < 7
    ) {
      throw new ProblemError(
        StatusCodes.UNPROCESSABLE_ENTITY,
        'Podany numer telefonu jest niepoprawny.',
        { field: 'phone' }
      );
    }
    const phone = payload.phone.trim();

    if (!Array.isArray(payload.items) || payload.items.length === 0) {
      throw new ProblemError(
        StatusCodes.UNPROCESSABLE_ENTITY,
        'Zamówienie musi zawierać co najmniej jeden produkt.',
        { field: 'items' }
      );
    }

    const resolvedItems = payload.items.map((item, index) => {
      if (!item || typeof item !== 'object') {
        throw new ProblemError(
          StatusCodes.UNPROCESSABLE_ENTITY,
          `Pozycja zamówienia nr ${index + 1} jest niepoprawna.`,
          { field: `items[${index}]` }
        );
      }

      if (!Number.isInteger(item.productId) || item.productId <= 0) {
        throw new ProblemError(
          StatusCodes.UNPROCESSABLE_ENTITY,
          `Identyfikator produktu w pozycji nr ${index + 1} musi być dodatnią liczbą całkowitą.`,
          { field: `items[${index}].productId` }
        );
      }

      if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
        throw new ProblemError(
          StatusCodes.UNPROCESSABLE_ENTITY,
          `Liczba sztuk w pozycji nr ${index + 1} musi być dodatnią liczbą całkowitą.`,
          { field: `items[${index}].quantity` }
        );
      }

      const product = this.productRepository.findById(item.productId);
      if (!product) {
        throw new ProblemError(
          StatusCodes.UNPROCESSABLE_ENTITY,
          `Produkt o identyfikatorze ${item.productId} nie istnieje.`,
          { field: `items[${index}].productId` }
        );
      }

      // Unit price is always taken from the database, never from the client payload.
      return {
        productId: product.id,
        quantity: item.quantity,
        unitPrice: product.unitPrice,
      };
    });

    const initialStatus = this.orderStatusRepository.findByName(
      ORDER_STATUSES.UNCONFIRMED
    );

    return this.orderRepository.createWithItems(
      {
        createdAt: new Date().toISOString(),
        statusId: initialStatus.id,
        username,
        email,
        phone,
      },
      resolvedItems
    );
  }

  updateOrderStatus(rawId, payload) {
    const id = parsePositiveInt(rawId, 'id');
    const order = this.orderRepository.findById(id);
    if (!order) {
      throw new ProblemError(
        StatusCodes.NOT_FOUND,
        `Zamówienie o identyfikatorze ${id} nie istnieje.`
      );
    }

    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new ProblemError(
        StatusCodes.BAD_REQUEST,
        'Ciało żądania musi być obiektem JSON.'
      );
    }

    let targetStatus = null;
    if (payload.statusId !== undefined) {
      if (!Number.isInteger(payload.statusId) || payload.statusId <= 0) {
        throw new ProblemError(
          StatusCodes.UNPROCESSABLE_ENTITY,
          'Identyfikator stanu zamówienia musi być dodatnią liczbą całkowitą.',
          { field: 'statusId' }
        );
      }
      targetStatus = this.orderStatusRepository.findById(payload.statusId);
    } else if (typeof payload.status === 'string' && payload.status.trim().length > 0) {
      targetStatus = this.orderStatusRepository.findByName(payload.status.trim());
    } else {
      throw new ProblemError(
        StatusCodes.UNPROCESSABLE_ENTITY,
        'Należy podać docelowy stan zamówienia (statusId lub status).',
        { field: 'statusId' }
      );
    }

    if (!targetStatus) {
      throw new ProblemError(
        StatusCodes.UNPROCESSABLE_ENTITY,
        'Podany stan zamówienia nie istnieje.',
        { field: 'statusId' }
      );
    }

    const currentStatus = this.orderStatusRepository.findById(order.statusId);
    const allowedNext = ALLOWED_TRANSITIONS[currentStatus.name] || [];
    if (!allowedNext.includes(targetStatus.name)) {
      throw new ProblemError(
        StatusCodes.CONFLICT,
        `Niedozwolona zmiana stanu zamówienia ze stanu '${currentStatus.name}' na '${targetStatus.name}'.`
      );
    }

    const approvedAt =
      targetStatus.name === ORDER_STATUSES.CONFIRMED
        ? new Date().toISOString()
        : null;

    return this.orderRepository.updateStatus(id, targetStatus.id, approvedAt);
  }
}
