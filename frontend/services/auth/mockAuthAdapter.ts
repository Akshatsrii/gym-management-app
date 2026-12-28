import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEMO_ACCOUNTS } from '../../data/mockAuth';
import {
  AuthResponseDTO,
  AuthSession,
  LoginRequestDTO,
  RegisterRequestDTO,
  UserAccount,
} from '../../data/types';
import { normalizeEmail } from '../../utils/validation';
import { ApiError } from '../apiClient';
import { STORAGE_KEYS } from '../config';
import { IAuthService } from './types';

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

/** Local AsyncStorage authentication adapter (used when ENV.USE_MOCK_API === true). */
export class MockAuthService implements IAuthService {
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

  async register(payload: RegisterRequestDTO): Promise<AuthResponseDTO> {
    const accounts = await readAdminAccountsFromStorage();
    const normalized = normalizeEmail(payload.email);

    if (accounts.some((acc) => normalizeEmail(acc.email) === normalized)) {
      throw new ApiError(
        'An admin account with this email already exists',
        409,
        { field: 'email' }
      );
    }

    const newAccount: UserAccount = {
      id: `admin-${Date.now()}`,
      name: payload.name.trim(),
      phone: '',
      email: normalized,
      password: payload.password,
      role: 'admin',
    };

    const nextAccounts = [...accounts, newAccount];
    await AsyncStorage.setItem(
      STORAGE_KEYS.ACCOUNTS,
      JSON.stringify(nextAccounts)
    );

    const session = toSession(newAccount);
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
