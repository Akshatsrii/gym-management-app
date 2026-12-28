import { ENV } from './config';
import { HttpAuthService } from './auth/httpAuthAdapter';
import { MockAuthService } from './auth/mockAuthAdapter';
import { IAuthService } from './auth/types';

export type { IAuthService };

export const authService: IAuthService = ENV.USE_MOCK_API
  ? new MockAuthService()
  : new HttpAuthService();
