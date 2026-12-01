import { getReasonPhrase } from 'http-status-codes';

/**
 * Custom error representing an RFC 9457 Problem Details response.
 */
export class ProblemError extends Error {
  /**
   * @param {number} status HTTP status code
   * @param {string} detail Human-readable explanation of the problem
   * @param {object} [options]
   * @param {string} [options.field] Name of the invalid field (for validation errors)
   * @param {string} [options.title] Short, human-readable summary
   * @param {string} [options.type] URI reference identifying the problem type
   */
  constructor(status, detail, options = {}) {
    super(detail);
    this.name = 'ProblemError';
    this.status = status;
    this.detail = detail;
    this.title = options.title || getReasonPhrase(status);
    this.type = options.type || 'about:blank';
    if (options.field !== undefined) {
      this.field = options.field;
    }
  }

  toProblemDetails() {
    const body = {
      type: this.type,
      title: this.title,
      status: this.status,
      detail: this.detail,
    };
    if (this.field !== undefined) {
      body.field = this.field;
    }
    return body;
  }
}
