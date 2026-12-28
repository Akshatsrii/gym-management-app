import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AuthResponseDTO,
  AuthSession,
  LoginRequestDTO,
  RegisterRequestDTO,
} from '../../data/types';
import { normalizeEmail } from '../../utils/validation';
import { ApiError, apiRequest } from '../apiClient';
import { STORAGE_KEYS } from '../config';
import { ENDPOINTS } from '../endpoints';
import { IAuthService } from './types';

interface BackendAuthResponse {
  token: string;
  admin: {
    id: string;
    name: string;
    email: string;
    role: 'admin';
  };
}

/** REST API authentication adapter connected to Gym_backend. */
export class HttpAuthService implements IAuthService {
  async restoreSession(): Promise<AuthSession | null> {
    const [token, cached] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKEN),
      AsyncStorage.getItem(STORAGE_KEYS.SESSION),
    ]);

    if (!token || !cached) return null;

    try {
      await apiRequest(ENDPOINTS.PLANS.LIST);
      const parsed = JSON.parse(cached) as AuthSession;
      return parsed.role === 'admin' ? parsed : null;
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.status === 401 || error.status === 403)
      ) {
        await this.logout();
        return null;
      }
      const parsed = JSON.parse(cached) as AuthSession;
      return parsed.role === 'admin' ? parsed : null;
    }
  }

  async login(payload: LoginRequestDTO): Promise<AuthResponseDTO> {
    const response = await apiRequest<BackendAuthResponse>(
      ENDPOINTS.AUTH.LOGIN,
      {
        method: 'POST',
        body: {
          email: normalizeEmail(payload.email),
          password: payload.password,
        },
        requiresAuth: false,
      }
    );

    return this.persistSession(response);
  }

  async register(payload: RegisterRequestDTO): Promise<AuthResponseDTO> {
    const response = await apiRequest<BackendAuthResponse>(
      ENDPOINTS.AUTH.SIGNUP,
      {
        method: 'POST',
        body: {
          name: payload.name.trim(),
          email: normalizeEmail(payload.email),
          password: payload.password,
        },
        requiresAuth: false,
      }
    );

    return this.persistSession(response);
  }

  async logout(): Promise<void> {
    await Promise.all([
      AsyncStorage.removeItem(STORAGE_KEYS.SESSION),
      AsyncStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN),
    ]);
  }

  private async persistSession(
    response: BackendAuthResponse
  ): Promise<AuthResponseDTO> {
    const session: AuthSession = {
      id: String(response.admin.id),
      name: response.admin.name,
      email: response.admin.email,
      phone: '',
      role: 'admin',
    };

    await Promise.all([
      AsyncStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(session)),
      AsyncStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, response.token),
    ]);

    return { user: session, token: response.token };
  }
}
