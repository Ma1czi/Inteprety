import { StatusCodes } from 'http-status-codes';
import { ORDER_STATUSES } from '../db/database.js';
import { ProblemError, validationError, requireObject } from '../utils/errors.js';

// An opinion can be added only to an order in one of these states.
const FINAL_STATUSES = [ORDER_STATUSES.COMPLETED, ORDER_STATUSES.CANCELLED];

export class OpinionService {
  constructor(opinionRepository, orderService) {
    this.opinionRepository = opinionRepository;
    this.orderService = orderService;
  }

  getOpinion(rawOrderId, user) {
    // getOrderById checks that the order exists (404) and belongs to the client (403).
    const order = this.orderService.getOrderById(rawOrderId, user);
    const opinion = this.opinionRepository.findByOrderId(order.id);
    if (!opinion) {
      throw new ProblemError(StatusCodes.NOT_FOUND, `Zamówienie o identyfikatorze ${order.id} nie ma opinii.`);
    }
    return opinion;
  }

  addOpinion(rawOrderId, payload, user) {
    const order = this.orderService.getOrderById(rawOrderId, user);
    requireObject(payload);

    const { rating, content } = payload;
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw validationError('rating', 'Ocena musi być liczbą całkowitą z zakresu 1-5.');
    }
    if (typeof content !== 'string' || content.trim() === '') {
      throw validationError('content', 'Treść opinii nie może być pusta.');
    }

    if (!FINAL_STATUSES.includes(order.statusName)) {
      throw new ProblemError(
        StatusCodes.CONFLICT,
        `Opinię można dodać tylko do zamówienia ZREALIZOWANEGO lub ANULOWANEGO (aktualny stan: ${order.statusName}).`
      );
    }
    if (this.opinionRepository.findByOrderId(order.id)) {
      throw new ProblemError(StatusCodes.CONFLICT, `Zamówienie o identyfikatorze ${order.id} ma już opinię.`);
    }

    return this.opinionRepository.create({
      orderId: order.id,
      rating,
      content: content.trim(),
      createdAt: new Date().toISOString(),
    });
  }
}
