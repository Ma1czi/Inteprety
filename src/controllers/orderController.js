import { StatusCodes } from 'http-status-codes';

export class OrderController {
  constructor(orderService) {
    this.orderService = orderService;
  }

  getAll = (req, res) => {
    const orders = this.orderService.getOrders(req.query);
    res.status(StatusCodes.OK).json(orders);
  };

  getById = (req, res) => {
    const order = this.orderService.getOrderById(req.params.id);
    res.status(StatusCodes.OK).json(order);
  };

  create = (req, res) => {
    const order = this.orderService.createOrder(req.body);
    res.status(StatusCodes.CREATED).json(order);
  };

  updateStatus = (req, res) => {
    const order = this.orderService.updateOrderStatus(req.params.id, req.body);
    res.status(StatusCodes.OK).json(order);
  };
}
