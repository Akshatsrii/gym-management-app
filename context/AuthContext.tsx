import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { DEMO_ACCOUNTS } from '../data/mockAuth';
import { AuthSession, UserAccount } from '../data/types';
import { normalizeEmail, normalizePhone } from '../utils/validation';

const ACCOUNTS_STORAGE_KEY = '@gym_accounts_v1';
const SESSION_STORAGE_KEY = '@gym_session_v1';

export type LoginResult =
  | { ok: true; user: AuthSession }
  | { ok: false; field: 'email' | 'password'; message: string };

export type RegisterInput = {
  name: string;
  phone: string;
  email: string;
  password: string;
};

export type RegisterResult =
  | { ok: true; user: AuthSession }
  | { ok: false; field: 'email'; message: string };

interface AuthContextValue {
  user: AuthSession | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<LoginResult>;
  register: (input: RegisterInput) => Promise<RegisterResult>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function toSession(account: UserAccount): AuthSession {
  const { password: _password, ...session } = account;
  return session;
}

/** Ensures demo accounts are always present alongside any registered accounts. */
function mergeWithDemoAccounts(stored: UserAccount[]): UserAccount[] {
  const merged = [...stored];
  for (const demo of DEMO_ACCOUNTS) {
    const exists = merged.some(
      (acc) => normalizeEmail(acc.email) === normalizeEmail(demo.email)
    );
    if (!exists) {
      merged.unshift(demo);
    }
  }
  return merged;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [accounts, setAccounts] = useState<UserAccount[]>(DEMO_ACCOUNTS);
  const [user, setUser] = useState<AuthSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function hydrateAuth() {
      try {
        const [storedAccountsRaw, storedSessionRaw] = await Promise.all([
          AsyncStorage.getItem(ACCOUNTS_STORAGE_KEY),
          AsyncStorage.getItem(SESSION_STORAGE_KEY),
        ]);

        if (!active) return;

        let loadedAccounts = DEMO_ACCOUNTS;
        if (storedAccountsRaw) {
          const parsed = JSON.parse(storedAccountsRaw) as UserAccount[];
          loadedAccounts = mergeWithDemoAccounts(parsed);
        } else {
          await AsyncStorage.setItem(
            ACCOUNTS_STORAGE_KEY,
            JSON.stringify(DEMO_ACCOUNTS)
          );
        }

        if (active) setAccounts(loadedAccounts);

        if (storedSessionRaw) {
          const parsedSession = JSON.parse(storedSessionRaw) as AuthSession;
          const matching = loadedAccounts.find(
            (acc) => acc.id === parsedSession.id
          );
          if (active) {
            setUser(matching ? toSession(matching) : parsedSession);
          }
        }
      } catch (error) {
        console.warn('Failed to load auth state from AsyncStorage:', error);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    hydrateAuth();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<LoginResult> => {
      const normalized = normalizeEmail(email);
      const match = accounts.find(
        (acc) => normalizeEmail(acc.email) === normalized
      );

      if (!match) {
        return {
          ok: false,
          field: 'email',
          message: 'No account found with this email',
        };
      }

      if (match.password !== password) {
        return {
          ok: false,
          field: 'password',
          message: 'Incorrect password',
        };
      }

      const session = toSession(match);
      setUser(session);
      try {
        await AsyncStorage.setItem(
          SESSION_STORAGE_KEY,
          JSON.stringify(session)
        );
      } catch (error) {
        console.warn('Failed to persist session:', error);
      }

      return { ok: true, user: session };
    },
    [accounts]
  );

  const register = useCallback(
    async (input: RegisterInput): Promise<RegisterResult> => {
      const normalized = normalizeEmail(input.email);
      const exists = accounts.some(
        (acc) => normalizeEmail(acc.email) === normalized
      );

      if (exists) {
        return {
          ok: false,
          field: 'email',
          message: 'An account with this email already exists',
        };
      }

      const newAccount: UserAccount = {
        id: `u-${Date.now()}`,
        name: input.name.trim(),
        phone: normalizePhone(input.phone),
        email: normalized,
        password: input.password,
        role: 'member',
        memberId: undefined,
      };

      const nextAccounts = [...accounts, newAccount];
      const session = toSession(newAccount);

      setAccounts(nextAccounts);
      setUser(session);

      try {
        await Promise.all([
          AsyncStorage.setItem(
            ACCOUNTS_STORAGE_KEY,
            JSON.stringify(nextAccounts)
          ),
          AsyncStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session)),
        ]);
      } catch (error) {
        console.warn('Failed to persist registered account:', error);
      }

      return { ok: true, user: session };
    },
    [accounts]
  );

  const logout = useCallback(async () => {
    setUser(null);
    try {
      await AsyncStorage.removeItem(SESSION_STORAGE_KEY);
    } catch (error) {
      console.warn('Failed to clear session:', error);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
