import { StatusCodes } from 'http-status-codes';
import { ProblemError } from '../utils/errors.js';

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

function validateNonEmptyString(value, fieldName, label) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new ProblemError(
      StatusCodes.UNPROCESSABLE_ENTITY,
      `${label} nie może być puste.`,
      { field: fieldName }
    );
  }
  return value.trim();
}

function validatePositiveNumber(value, fieldName, label) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new ProblemError(
      StatusCodes.UNPROCESSABLE_ENTITY,
      `${label} musi być liczbą większą od zera.`,
      { field: fieldName }
    );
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
    const id = parsePositiveInt(rawId, 'id');
    const product = this.productRepository.findById(id);
    if (!product) {
      throw new ProblemError(
        StatusCodes.NOT_FOUND,
        `Produkt o identyfikatorze ${id} nie istnieje.`
      );
    }
    return product;
  }

  createProduct(payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new ProblemError(
        StatusCodes.BAD_REQUEST,
        'Ciało żądania musi być obiektem JSON.'
      );
    }

    const name = validateNonEmptyString(payload.name, 'name', 'Nazwa produktu');
    const description = validateNonEmptyString(
      payload.description,
      'description',
      'Opis produktu'
    );
    const unitPrice = validatePositiveNumber(
      payload.unitPrice,
      'unitPrice',
      'Cena jednostkowa produktu'
    );
    const unitWeight = validatePositiveNumber(
      payload.unitWeight,
      'unitWeight',
      'Waga jednostkowa produktu'
    );

    const categoryId = payload.categoryId;
    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      throw new ProblemError(
        StatusCodes.UNPROCESSABLE_ENTITY,
        'Identyfikator kategorii musi być dodatnią liczbą całkowitą.',
        { field: 'categoryId' }
      );
    }

    const category = this.categoryRepository.findById(categoryId);
    if (!category) {
      throw new ProblemError(
        StatusCodes.UNPROCESSABLE_ENTITY,
        `Kategoria o identyfikatorze ${categoryId} nie istnieje.`,
        { field: 'categoryId' }
      );
    }

    return this.productRepository.create({
      name,
      description,
      unitPrice,
      unitWeight,
      categoryId,
    });
  }

  updateProduct(rawId, payload) {
    const id = parsePositiveInt(rawId, 'id');
    const existing = this.productRepository.findById(id);
    if (!existing) {
      throw new ProblemError(
        StatusCodes.NOT_FOUND,
        `Produkt o identyfikatorze ${id} nie istnieje.`
      );
    }

    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new ProblemError(
        StatusCodes.BAD_REQUEST,
        'Ciało żądania musi być obiektem JSON.'
      );
    }

    const updates = {};

    if (payload.name !== undefined) {
      updates.name = validateNonEmptyString(payload.name, 'name', 'Nazwa produktu');
    }
    if (payload.description !== undefined) {
      updates.description = validateNonEmptyString(
        payload.description,
        'description',
        'Opis produktu'
      );
    }
    if (payload.unitPrice !== undefined) {
      updates.unitPrice = validatePositiveNumber(
        payload.unitPrice,
        'unitPrice',
        'Cena jednostkowa produktu'
      );
    }
    if (payload.unitWeight !== undefined) {
      updates.unitWeight = validatePositiveNumber(
        payload.unitWeight,
        'unitWeight',
        'Waga jednostkowa produktu'
      );
    }
    if (payload.categoryId !== undefined) {
      if (!Number.isInteger(payload.categoryId) || payload.categoryId <= 0) {
        throw new ProblemError(
          StatusCodes.UNPROCESSABLE_ENTITY,
          'Identyfikator kategorii musi być dodatnią liczbą całkowitą.',
          { field: 'categoryId' }
        );
      }
      const category = this.categoryRepository.findById(payload.categoryId);
      if (!category) {
        throw new ProblemError(
          StatusCodes.UNPROCESSABLE_ENTITY,
          `Kategoria o identyfikatorze ${payload.categoryId} nie istnieje.`,
          { field: 'categoryId' }
        );
      }
      updates.categoryId = payload.categoryId;
    }

    if (Object.keys(updates).length === 0) {
      throw new ProblemError(
        StatusCodes.BAD_REQUEST,
        'Nie podano żadnych pól do aktualizacji.'
      );
    }

    return this.productRepository.update(id, updates);
  }
}
