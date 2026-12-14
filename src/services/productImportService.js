import { StatusCodes } from 'http-status-codes';
import { parse } from 'csv-parse/sync';
import { ProblemError, validationError } from '../utils/errors.js';

export class ProductImportService {
  constructor(productService, productRepository) {
    this.productService = productService;
    this.productRepository = productRepository;
  }

  /**
   * Adds products from JSON or CSV data to an empty product table.
   * If any product is invalid or duplicated, no product is added.
   * @param {unknown} body JSON array of products, or CSV text
   * @param {boolean} isCsv Whether the body is CSV text
   */
  importProducts(body, isCsv) {
    if (this.productRepository.count() > 0) {
      throw new ProblemError(
        StatusCodes.CONFLICT,
        'Baza danych zawiera już produkty. Inicjalizacja jest możliwa tylko dla pustej bazy produktów.'
      );
    }

    const records = isCsv ? this.parseCsv(body) : body;
    if (!Array.isArray(records) || records.length === 0) {
      throw new ProblemError(
        StatusCodes.BAD_REQUEST,
        'Dane muszą zawierać niepustą listę produktów (tablica JSON lub plik CSV).'
      );
    }

    const names = new Set();
    const products = records.map((record, index) => {
      let product;
      try {
        // Same validation rules as in POST /products.
        product = this.productService.validateNewProduct(record ?? {});
      } catch (err) {
        throw validationError(err.field, `Produkt nr ${index + 1}: ${err.detail}`);
      }

      const key = product.name.toLowerCase();
      if (names.has(key)) {
        throw validationError('name', `Produkt nr ${index + 1}: duplikat produktu '${product.name}'.`);
      }
      names.add(key);
      return product;
    });

    // All products are saved in one transaction.
    this.productRepository.createMany(products);
    return { inserted: products.length };
  }

  /** Parses CSV with a header row: name,description,unitPrice,unitWeight,categoryId */
  parseCsv(text) {
    let rows;
    try {
      rows = parse(text, { columns: true, trim: true, skip_empty_lines: true });
    } catch {
      throw new ProblemError(StatusCodes.BAD_REQUEST, 'Niepoprawny format pliku CSV.');
    }
    // CSV values are text: convert numeric columns to numbers.
    return rows.map((row) => ({
      ...row,
      unitPrice: Number(row.unitPrice),
      unitWeight: Number(row.unitWeight),
      categoryId: Number(row.categoryId),
    }));
  }
}
