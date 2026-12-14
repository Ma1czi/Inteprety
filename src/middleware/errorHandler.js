import { StatusCodes, ReasonPhrases } from 'http-status-codes';
import { ProblemError } from '../utils/errors.js';

function sendProblem(res, status, title, detail) {
  res.status(status).type('application/problem+json').json({ type: 'about:blank', title, status, detail });
}

export function notFoundHandler(_req, res) {
  sendProblem(res, StatusCodes.NOT_FOUND, ReasonPhrases.NOT_FOUND, 'Żądany zasób nie został znaleziony.');
}

export function errorHandler(err, _req, res, _next) {
  // Expected errors thrown by the application (validation, 404, 409, ...).
  if (err instanceof ProblemError) {
    return res.status(err.status).type('application/problem+json').json(err.toProblemDetails());
  }

  // Invalid JSON in the request body (thrown by express.json()).
  if (err.type === 'entity.parse.failed') {
    return sendProblem(res, StatusCodes.BAD_REQUEST, ReasonPhrases.BAD_REQUEST, 'Niepoprawna składnia JSON w ciele żądania.');
  }

  // Unexpected error: log details on the server, never send them to the client.
  console.error(err);
  sendProblem(res, StatusCodes.INTERNAL_SERVER_ERROR, ReasonPhrases.INTERNAL_SERVER_ERROR, 'Wystąpił nieoczekiwany błąd serwera.');
}
