import { JwtPayload } from '../../../common/interface/identity.interface';

export interface BoardSocketData {
  user?: JwtPayload;
}

export interface ProjectRoomPayload {
  projectId?: unknown;
}
