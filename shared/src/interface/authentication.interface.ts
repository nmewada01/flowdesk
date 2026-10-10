import { AuthProvider } from "../enums/auth-provider.enum";

export interface IUserProfile {
  userId: number;
  email: string;
  name: string;
  username: string;
  provider: AuthProvider;
  roles: string[];
  permissions: string[];
}

export interface IAuthResult extends IAuthResponse {
  refreshToken: string;
}

export interface IAuthResponse {
  user: IUserProfile;
  accessToken: string;
}

export interface ITokens {
  accessToken: string;
  refreshToken: string;
}

export interface ILoginRequest {
  email: string;
  password: string;
}

export interface IRegisterRequest {
  email: string;
  password: string;
  name: string;
  username: string;
}

export interface IGoogleLoginRequest {
  idToken: string;
}

export interface IRefreshToken {
  refreshToken: string;
}

export interface IPasswordResetRequest {
  email: string;
}

export interface IResetPasswordRequest {
  token: string;
  password: string;
}

export interface IMessageResponse {
  message: string;
}

export interface IRefreshTokenAttributes {
  refreshTokenId: number;
  tokenHash: string;
  userId: number;
  revoked?: boolean;
  expiresAt: Date;
  createdAt?: Date;
}
