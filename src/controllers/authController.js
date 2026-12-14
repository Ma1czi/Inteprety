import { StatusCodes } from 'http-status-codes';

export class AuthController {
  constructor(authService) {
    this.authService = authService;
  }

  login = async (req, res) => {
    const result = await this.authService.login(req.body);
    res.status(StatusCodes.OK).json(result);
  };
}
