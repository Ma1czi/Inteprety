import { StatusCodes } from 'http-status-codes';

export class InitController {
  constructor(productImportService) {
    this.productImportService = productImportService;
  }

  init = (req, res) => {
    // Content-Type: text/csv -> CSV text, otherwise JSON array.
    const isCsv = Boolean(req.is('text/csv'));
    const result = this.productImportService.importProducts(req.body, isCsv);
    res.status(StatusCodes.OK).json(result);
  };
}
