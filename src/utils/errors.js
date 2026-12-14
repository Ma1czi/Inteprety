import { getReasonPhrase, StatusCodes } from 'http-status-codes';

/**
 * Error returned to the client in the Problem Details format (RFC 9457).
 */
export class ProblemError extends Error {
  /**
   * @param {number} status HTTP status code
   * @param {string} detail Human-readable explanation of the problem
   * @param {{ field?: string }} [options] Name of the invalid field (for validation errors)
   */
  constructor(status, detail, options = {}) {
    super(detail);
    this.status = status;
    this.detail = detail;
    this.field = options.field;
  }

  toProblemDetails() {
    return {
      type: 'about:blank',
      title: getReasonPhrase(this.status),
      status: this.status,
      detail: this.detail,
      field: this.field, // omitted from JSON when undefined
    };
  }
}

/** 422 error for an invalid field. */
export function validationError(field, detail) {
  return new ProblemError(StatusCodes.UNPROCESSABLE_ENTITY, detail, { field });
}

/** Parses an identifier from the URL or query string; 400 if it is not a positive integer. */
export function parseId(value, name = 'id') {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ProblemError(
      StatusCodes.BAD_REQUEST,
      `Parametr '${name}' musi być dodatnią liczbą całkowitą.`,
      { field: name }
    );
  }
  return id;
}

/** 400 if the request body is not a JSON object. */
export function requireObject(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ProblemError(StatusCodes.BAD_REQUEST, 'Ciało żądania musi być obiektem JSON.');
  }
}
