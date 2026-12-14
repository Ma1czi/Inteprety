import { StatusCodes } from 'http-status-codes';
import { ProblemError } from '../utils/errors.js';

export function createAuthMiddleware(authService) {
  /** Requires the header "Authorization: Bearer <token>" and saves the user in req.user. */
  const authenticate = (req, _res, next) => {
    const header = req.get('Authorization') || '';
    if (!header.startsWith('Bearer ')) {
      throw new ProblemError(StatusCodes.UNAUTHORIZED, "Brak nagłówka 'Authorization: Bearer <token>'.");
    }
    req.user = authService.verifyToken(header.slice('Bearer '.length));
    next();
  };

  /** Allows only users with one of the given roles (used after authenticate). */
  const authorize = (...roles) => (req, _res, next) => {
    if (!roles.includes(req.user.role)) {
      throw new ProblemError(StatusCodes.FORBIDDEN, `Brak uprawnień. Wymagana rola: ${roles.join(' lub ')}.`);
    }
    next();
  };

  return { authenticate, authorize };
}
