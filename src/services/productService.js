import { StatusCodes } from 'http-status-codes';
import { ProblemError, validationError, parseId, requireObject } from '../utils/errors.js';

function validateText(value, field, label) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw validationError(field, `${label} nie może być puste.`);
  }
  return value.trim();
}

function validatePositiveNumber(value, field, label) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw validationError(field, `${label} musi być liczbą większą od zera.`);
  }
  return value;
}

export class ProductService {
  constructor(productRepository, categoryRepository) {
    this.productRepository = productRepository;
    this.categoryRepository = categoryRepository;
  }

  getAllProducts() {
    return this.productRepository.findAll();
  }

  getProductById(rawId) {
    const id = parseId(rawId);
    const product = this.productRepository.findById(id);
    if (!product) {
      throw new ProblemError(StatusCodes.NOT_FOUND, `Produkt o identyfikatorze ${id} nie istnieje.`);
    }
    return product;
  }

  createProduct(payload) {
    requireObject(payload);
    return this.productRepository.create(this.validateNewProduct(payload));
  }

  /**
   * Validates all fields of a new product (also used by POST /init).
   * Throws a 422 error with the name of the invalid field.
   */
  validateNewProduct(payload) {
    return {
      name: validateText(payload.name, 'name', 'Nazwa produktu'),
      description: validateText(payload.description, 'description', 'Opis produktu'),
      unitPrice: validatePositiveNumber(payload.unitPrice, 'unitPrice', 'Cena jednostkowa produktu'),
      unitWeight: validatePositiveNumber(payload.unitWeight, 'unitWeight', 'Waga jednostkowa produktu'),
      categoryId: this.validateCategoryId(payload.categoryId),
    };
  }

  validateCategoryId(categoryId) {
    if (!Number.isInteger(categoryId) || !this.categoryRepository.findById(categoryId)) {
      throw validationError('categoryId', `Kategoria o identyfikatorze ${categoryId} nie istnieje.`);
    }
    return categoryId;
  }

  updateProduct(rawId, payload) {
    const id = parseId(rawId);
    if (!this.productRepository.findById(id)) {
      throw new ProblemError(StatusCodes.NOT_FOUND, `Produkt o identyfikatorze ${id} nie istnieje.`);
    }
    requireObject(payload);

    // Only the fields present in the request are validated and updated.
    const updates = {};
    if (payload.name !== undefined) {
      updates.name = validateText(payload.name, 'name', 'Nazwa produktu');
    }
    if (payload.description !== undefined) {
      updates.description = validateText(payload.description, 'description', 'Opis produktu');
    }
    if (payload.unitPrice !== undefined) {
      updates.unitPrice = validatePositiveNumber(payload.unitPrice, 'unitPrice', 'Cena jednostkowa produktu');
    }
    if (payload.unitWeight !== undefined) {
      updates.unitWeight = validatePositiveNumber(payload.unitWeight, 'unitWeight', 'Waga jednostkowa produktu');
    }
    if (payload.categoryId !== undefined) {
      updates.categoryId = this.validateCategoryId(payload.categoryId);
    }

    if (Object.keys(updates).length === 0) {
      throw new ProblemError(StatusCodes.BAD_REQUEST, 'Nie podano żadnych pól do aktualizacji.');
    }
    return this.productRepository.update(id, updates);
  }
}
