import { StatusCodes } from 'http-status-codes';

export class OpinionController {
  constructor(opinionService) {
    this.opinionService = opinionService;
  }

  get = (req, res) => {
    const opinion = this.opinionService.getOpinion(req.params.id, req.user);
    res.status(StatusCodes.OK).json(opinion);
  };

  create = (req, res) => {
    const opinion = this.opinionService.addOpinion(req.params.id, req.body, req.user);
    res.status(StatusCodes.CREATED).json(opinion);
  };
}
