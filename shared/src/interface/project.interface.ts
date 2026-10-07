import { IProjectSummary, ProjectStatus } from "./dashboard.interface";

export interface ICreateProjectRequest {
  name: string;
  key: string;
  description?: string;
}

export interface IUpdateProjectRequest {
  name?: string;
  description?: string;
  status?: ProjectStatus;
}

export interface IProjectDetail extends IProjectSummary {
  createdBy: number;
  createdAt: string;
  updatedAt: string;
}

export interface IAddProjectMemberRequest {
  userId: number;
}

export interface IProjectMemberCandidate {
  userId: number;
  name: string;
  email: string;
}

export interface IProjectMember {
  userId: number;
  name: string;
  username: string;
  email: string;
  isOwner: boolean;
}
