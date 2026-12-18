import { inject, Injectable } from '@angular/core';
import {
  getError,
  IAuthResponse,
  IGoogleLoginRequest,
  ILoginRequest,
  IMessageResponse,
  IPasswordResetRequest,
  IRegisterRequest,
  IResetPasswordRequest,
  IResponse,
  IUserProfile,
} from '@flowdesk/shared';
import { HttpService } from '../../../core/services/http.service';
import { AUTH_API } from '../api-url';

@Injectable({ providedIn: 'root' })
export class AuthApiService {
  private readonly httpService = inject(HttpService);

  async register(payload: IRegisterRequest): Promise<IUserProfile> {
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

  async login(payload: ILoginRequest): Promise<IAuthResponse> {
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
      const payload: IGoogleLoginRequest = { idToken };
      const response = await this.httpService.postRequest<IResponse<IAuthResponse>>(
        AUTH_API.GOOGLE_AUTH_URL,
        payload,
      );
      return response.data ? response.data : ({} as IAuthResponse);
    } catch (error) {
      throw getError(error);
    }
  }

  async getGoogleClientId(): Promise<string> {
    try {
      const response = await this.httpService.getRequest<
        IResponse<{ clientId: string }>
      >(AUTH_API.GOOGLE_CLIENT_ID_URL);
      return response.data?.clientId ?? '';
    } catch (error) {
      throw getError(error);
    }
  }

  async requestPasswordReset(email: string): Promise<void> {
    try {
      const payload: IPasswordResetRequest = { email };
      await this.httpService.postRequest<IResponse<IMessageResponse>>(
        AUTH_API.FORGOT_PASSWORD_URL,
        payload,
      );
    } catch (error) {
      throw getError(error);
    }
  }

  async resetPassword(token: string, password: string): Promise<void> {
    try {
      const payload: IResetPasswordRequest = { token, password };
      await this.httpService.postRequest<IResponse<IMessageResponse>>(
        AUTH_API.RESET_PASSWORD_URL,
        payload,
      );
    } catch (error) {
      throw getError(error);
    }
  }
}
