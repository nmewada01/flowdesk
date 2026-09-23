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
