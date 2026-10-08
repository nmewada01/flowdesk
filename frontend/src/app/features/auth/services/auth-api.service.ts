import { inject, Injectable } from '@angular/core';
import { getError, IAuthResponse, IResponse, IUserProfile } from '@flowdesk/shared';
import { HttpService } from '../../../core/services/http.service';
import { AUTH_API } from '../api-url';

@Injectable({ providedIn: 'root' })
export class AuthApiService {
  private readonly httpService = inject(HttpService);

  async register(payload: {
    email: string;
    password: string;
    name: string;
    username: string;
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
    try {
      const response = await this.httpService.postRequest<IResponse<IAuthResponse>>(
        AUTH_API.LOGIN_URL,
        payload,
      );

      return response.data ? response.data : ({} as IAuthResponse);
    } catch (error) {
      throw getError(error);
    }
  }

  async refresh(): Promise<IAuthResponse> {
    try {
      const response = await this.httpService.postRequest<
        IResponse<{ accessToken: string; user: IUserProfile }>
      >(AUTH_API.REFRESH_TOKEN, {});
      return response.data ? response.data : ({} as IAuthResponse);
    } catch (error) {
      throw getError(error);
    }
  }

  async logout(): Promise<void> {
    try {
      await this.httpService.postRequest(AUTH_API.LOGOUT_URL, {});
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

  async requestPasswordReset(email: string): Promise<void> {
    try {
      await this.httpService.postRequest<IResponse<{ message: string }>>(
        AUTH_API.FORGOT_PASSWORD_URL,
        { email },
      );
    } catch (error) {
      throw getError(error);
    }
  }

  async resetPassword(token: string, password: string): Promise<void> {
    try {
      await this.httpService.postRequest<IResponse<{ message: string }>>(
        AUTH_API.RESET_PASSWORD_URL,
        { token, password },
      );
    } catch (error) {
      throw getError(error);
    }
  }
}
