import { StatusCodes, ReasonPhrases } from 'http-status-codes';
import { ProblemError } from '../utils/errors.js';

export function notFoundHandler(_req, res) {
  res
    .status(StatusCodes.NOT_FOUND)
    .type('application/problem+json')
    .json({
      type: 'about:blank',
      title: ReasonPhrases.NOT_FOUND,
      status: StatusCodes.NOT_FOUND,
      detail: 'Żądany zasób nie został znaleziony.',
    });
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ProblemError) {
    return res
      .status(err.status)
      .type('application/problem+json')
      .json(err.toProblemDetails());
  }

  if (err instanceof SyntaxError && err.status === StatusCodes.BAD_REQUEST && 'body' in err) {
    return res
      .status(StatusCodes.BAD_REQUEST)
      .type('application/problem+json')
      .json({
        type: 'about:blank',
        title: ReasonPhrases.BAD_REQUEST,
        status: StatusCodes.BAD_REQUEST,
        detail: 'Niepoprawna składnia JSON w ciele żądania.',
      });
  }

  return res
    .status(StatusCodes.INTERNAL_SERVER_ERROR)
    .type('application/problem+json')
    .json({
      type: 'about:blank',
      title: ReasonPhrases.INTERNAL_SERVER_ERROR,
      status: StatusCodes.INTERNAL_SERVER_ERROR,
      detail: 'Wystąpił nieoczekiwany błąd serwera.',
    });
}
