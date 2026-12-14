import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { StatusCodes } from 'http-status-codes';
import { ProblemError, validationError, requireObject } from '../utils/errors.js';

const TOKEN_EXPIRES_IN = '1h';

/** Hashes a password with bcrypt (passwords are never stored in plain text). */
export function hashPassword(password) {
  return bcrypt.hash(password, 10);
}

export class AuthService {
  constructor(userRepository, jwtSecret) {
    if (!jwtSecret) {
      throw new Error('Brak konfiguracji JWT_SECRET - ustaw ją w pliku .env.');
    }
    this.userRepository = userRepository;
    this.jwtSecret = jwtSecret;
  }

  /** Checks the login and password and returns a JWT token valid for 1 hour. */
  async login(payload) {
    requireObject(payload);
    if (typeof payload.username !== 'string' || payload.username === '') {
      throw validationError('username', "Pole 'username' jest wymagane.");
    }
    if (typeof payload.password !== 'string' || payload.password === '') {
      throw validationError('password', "Pole 'password' jest wymagane.");
    }

    const user = this.userRepository.findByUsername(payload.username);
    if (!user || !(await bcrypt.compare(payload.password, user.passwordHash))) {
      throw new ProblemError(StatusCodes.UNAUTHORIZED, 'Niepoprawna nazwa użytkownika lub hasło.');
    }

    const token = jwt.sign({ username: user.username, role: user.role }, this.jwtSecret, {
      expiresIn: TOKEN_EXPIRES_IN,
    });
    return { token, user: { id: user.id, username: user.username, role: user.role } };
  }

  /** Returns the user saved in the token, or throws 401 if the token is invalid or expired. */
  verifyToken(token) {
    try {
      const { username, role } = jwt.verify(token, this.jwtSecret);
      return { username, role };
    } catch {
      throw new ProblemError(StatusCodes.UNAUTHORIZED, 'Niepoprawny lub wygasły token.');
    }
  }
}
