import { StatusCodes } from 'http-status-codes';

export class CategoryController {
  constructor(categoryRepository) {
    this.categoryRepository = categoryRepository;
  }

  getAll = (_req, res) => {
    const categories = this.categoryRepository.findAll();
    res.status(StatusCodes.OK).json(categories);
  };
}
