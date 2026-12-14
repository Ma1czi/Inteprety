import { StatusCodes } from 'http-status-codes';

export class ProductController {
  constructor(productService, seoDescriptionService) {
    this.productService = productService;
    this.seoDescriptionService = seoDescriptionService;
  }

  getAll = (_req, res) => {
    const products = this.productService.getAllProducts();
    res.status(StatusCodes.OK).json(products);
  };

  getById = (req, res) => {
    const product = this.productService.getProductById(req.params.id);
    res.status(StatusCodes.OK).json(product);
  };

  create = (req, res) => {
    const product = this.productService.createProduct(req.body);
    res.status(StatusCodes.CREATED).json(product);
  };

  update = (req, res) => {
    const product = this.productService.updateProduct(req.params.id, req.body);
    res.status(StatusCodes.OK).json(product);
  };

  generateSeoDescription = async (req, res) => {
    const result = await this.seoDescriptionService.generate(req.params.id);
    res.status(StatusCodes.OK).json(result);
  };
}
