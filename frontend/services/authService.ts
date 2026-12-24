import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEMO_ACCOUNTS } from '../data/mockAuth';
import {
  AuthResponseDTO,
  AuthSession,
  LoginRequestDTO,
  UserAccount,
} from '../data/types';
import { normalizeEmail } from '../utils/validation';
import { ApiError, apiRequest } from './apiClient';
import { ENV, STORAGE_KEYS } from './config';

export interface IAuthService {
  restoreSession(): Promise<AuthSession | null>;
  login(payload: LoginRequestDTO): Promise<AuthResponseDTO>;
  logout(): Promise<void>;
}

function toSession(account: UserAccount): AuthSession {
  const { password: _password, ...session } = account;
  return session;
}

function filterAdminAccounts(stored: UserAccount[]): UserAccount[] {
  const adminList = stored.filter((acc) => acc.role === 'admin');
  for (const demo of DEMO_ACCOUNTS) {
    const exists = adminList.some(
      (acc) => normalizeEmail(acc.email) === normalizeEmail(demo.email)
    );
    if (!exists) {
      adminList.unshift(demo);
    }
  }
  return adminList;
}

async function readAdminAccountsFromStorage(): Promise<UserAccount[]> {
  const raw = await AsyncStorage.getItem(STORAGE_KEYS.ACCOUNTS);
  if (!raw) {
    await AsyncStorage.setItem(
      STORAGE_KEYS.ACCOUNTS,
      JSON.stringify(DEMO_ACCOUNTS)
    );
    return DEMO_ACCOUNTS;
  }
  const parsed = JSON.parse(raw) as UserAccount[];
  return filterAdminAccounts(Array.isArray(parsed) ? parsed : []);
}

/**
 * Local AsyncStorage implementation (used when ENV.USE_MOCK_API === true).
 */
class MockAuthService implements IAuthService {
  async restoreSession(): Promise<AuthSession | null> {
    const [accounts, sessionRaw] = await Promise.all([
      readAdminAccountsFromStorage(),
      AsyncStorage.getItem(STORAGE_KEYS.SESSION),
    ]);

    if (!sessionRaw) return null;

    const parsedSession = JSON.parse(sessionRaw) as AuthSession;
    if (parsedSession.role !== 'admin') {
      await this.logout();
      return null;
    }

    const matching = accounts.find((acc) => acc.id === parsedSession.id);
    return matching ? toSession(matching) : parsedSession;
  }

  async login(payload: LoginRequestDTO): Promise<AuthResponseDTO> {
    const accounts = await readAdminAccountsFromStorage();
    const normalized = normalizeEmail(payload.email);

    const match = accounts.find(
      (acc) => normalizeEmail(acc.email) === normalized
    );

    if (!match) {
      throw new ApiError('No admin account found with this email', 404, {
        field: 'email',
      });
    }

    if (match.password !== payload.password) {
      throw new ApiError('Incorrect password', 401, {
        field: 'password',
      });
    }

    const session = toSession(match);
    const token = `mock-token-${session.id}`;

    await Promise.all([
      AsyncStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(session)),
      AsyncStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, token),
    ]);

    return { user: session, token };
  }

  async logout(): Promise<void> {
    await Promise.all([
      AsyncStorage.removeItem(STORAGE_KEYS.SESSION),
      AsyncStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN),
    ]);
  }
}

interface BackendLoginResponse {
  token: string;
  admin: {
    id: string;
    name: string;
    email: string;
    role: 'admin';
  };
}

/**
 * REST API implementation connected to Gym_backend.
 * Uses:
 * - POST /api/admin/login -> { token, admin: { id, name, email, role } }
 * - GET  /api/plans       -> verifies stored JWT token on session restore
 */
class HttpAuthService implements IAuthService {
  async restoreSession(): Promise<AuthSession | null> {
    const [token, cached] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKEN),
      AsyncStorage.getItem(STORAGE_KEYS.SESSION),
    ]);

    if (!token || !cached) return null;

    try {
      await apiRequest('/plans');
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
    const response = await apiRequest<BackendLoginResponse>('/admin/login', {
      method: 'POST',
      body: {
        email: normalizeEmail(payload.email),
        password: payload.password,
      },
      requiresAuth: false,
    });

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

  async logout(): Promise<void> {
    await Promise.all([
      AsyncStorage.removeItem(STORAGE_KEYS.SESSION),
      AsyncStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN),
    ]);
  }
}

export const authService: IAuthService = ENV.USE_MOCK_API
  ? new MockAuthService()
  : new HttpAuthService();
