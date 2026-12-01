import { StatusCodes } from 'http-status-codes';

export class OrderStatusController {
  constructor(orderStatusRepository) {
    this.orderStatusRepository = orderStatusRepository;
  }

  getAll = (_req, res) => {
    const statuses = this.orderStatusRepository.findAll();
    res.status(StatusCodes.OK).json(statuses);
  };
}
