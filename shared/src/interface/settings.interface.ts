import { SettingCategory } from "../types";

export interface IFeatureSetting {
  category: SettingCategory;
  emailEnabled: boolean;
  activityEnabled: boolean;
  aiEnabled: boolean;
  updatedAt: string;
}

export interface IUpdateFeatureSettingRequest {
  emailEnabled?: boolean;
  activityEnabled?: boolean;
  aiEnabled?: boolean;
}
