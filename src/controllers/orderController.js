import { StatusCodes } from 'http-status-codes';

export class OrderController {
  constructor(orderService) {
    this.orderService = orderService;
  }

  getAll = (req, res) => {
    const orders = this.orderService.getOrders(req.query, req.user);
    res.status(StatusCodes.OK).json(orders);
  };

  getById = (req, res) => {
    const order = this.orderService.getOrderById(req.params.id, req.user);
    res.status(StatusCodes.OK).json(order);
  };

  create = (req, res) => {
    // The order is always placed on behalf of the logged-in user (username from the token).
    const order = this.orderService.createOrder(req.body, req.user.username);
    res.status(StatusCodes.CREATED).json(order);
  };

  updateStatus = (req, res) => {
    const order = this.orderService.updateOrderStatus(req.params.id, req.body);
    res.status(StatusCodes.OK).json(order);
  };
}
