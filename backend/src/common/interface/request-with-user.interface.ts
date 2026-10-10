import { Request } from 'express';
import { JwtPayload } from './identity.interface';

export interface RequestWithUser extends Request {
  user: JwtPayload;
}
