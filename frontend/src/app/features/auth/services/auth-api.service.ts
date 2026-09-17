import { Injectable } from '@angular/core';
import {
  getError,
  IResponse,
  IUserProfile,
  IAuthResponse,
  LOCAL_URL,
  ITokens,
} from '@flowdesk/shared';
import { AUTH_API } from '../api-url';
import { HttpService } from '../../../core/services/http.service';

@Injectable({ providedIn: 'root' })
export class AuthApiService {
  constructor(private readonly httpService: HttpService) {}

  async register(payload: {
    email: string;
    password: string;
    name: string;
  }): Promise<IUserProfile> {
    try {
      const response = await this.httpService.postRequest<IResponse<IUserProfile>>(
        AUTH_API.REGISTER_URL,
        payload,
      );
      return response.data ? response.data : ({} as IUserProfile);
    } catch (error) {
      throw getError(error);
    }
  }

  async login(payload: { email: string; password: string }): Promise<IAuthResponse> {
    console.log('payload: ', payload);
    try {
      console.log('AUTH_API.LOGIN_URL: ', AUTH_API.LOGIN_URL);
      const response = await this.httpService.postRequest<IResponse<IAuthResponse>>(
        AUTH_API.LOGIN_URL,
        payload,
      );
      console.log('response: ', response);

      return response.data ? response.data : ({} as IAuthResponse);
    } catch (error) {
      throw getError(error);
    }
  }

  async refresh(refreshToken: string): Promise<ITokens> {
    try {
      const response = await this.httpService.postRequest<
        IResponse<{ accessToken: string; refreshToken: string }>
      >(AUTH_API.REFRESH_TOKEN, { refreshToken });

      return response.data ? response.data : ({} as { accessToken: string; refreshToken: string });
    } catch (error) {
      throw getError(error);
    }
  }

  async logout(refreshToken: string): Promise<boolean> {
    try {
      const response = await this.httpService.postRequest<IResponse<boolean>>(AUTH_API.LOGOUT_URL, {
        refreshToken,
      });
      console.log('response: ', response);
      return response.data ? response.data : false;
    } catch (error) {
      throw getError(error);
    }
  }

  async googleLogin(idToken: string): Promise<IAuthResponse> {
    try {
      const response = await this.httpService.postRequest<IResponse<IAuthResponse>>(
        AUTH_API.GOOGLE_AUTH_URL,
        { idToken },
      );
      return response.data ? response.data : ({} as IAuthResponse);
    } catch (error) {
      throw getError(error);
    }
  }
}
