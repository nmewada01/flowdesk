import { inject, Injectable } from '@angular/core';
import {
  getError,
  IFeatureSetting,
  IResponse,
  IUpdateFeatureSettingRequest,
  SettingCategory,
} from '@flowdesk/shared';
import { HttpService } from '../../../core/services/http.service';
import { SETTINGS_API } from '../api-url';

@Injectable({ providedIn: 'root' })
export class SettingsApiService {
  private readonly httpService = inject(HttpService);

  async findAllSettings(): Promise<IFeatureSetting[]> {
    try {
      const response = await this.httpService.getRequest<IResponse<IFeatureSetting[]>>(
        SETTINGS_API.BASE,
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }

  async updateSettingForCategory(
    category: SettingCategory,
    dto: IUpdateFeatureSettingRequest,
  ): Promise<IFeatureSetting> {
    try {
      const response = await this.httpService.patchRequest<IResponse<IFeatureSetting>>(
        SETTINGS_API.BY_CATEGORY(category),
        dto,
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }
}
