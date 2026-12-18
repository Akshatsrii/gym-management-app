import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { AuthSession, RegisterRequestDTO } from '../data/types';
import { ApiError, authService } from '../services';

export type LoginResult =
  | { ok: true; user: AuthSession }
  | { ok: false; field: 'email' | 'password' | 'general'; message: string };

export type RegisterInput = RegisterRequestDTO;

export type RegisterResult =
  | { ok: true; user: AuthSession }
  | { ok: false; field: 'email' | 'general'; message: string };

interface AuthContextValue {
  user: AuthSession | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<LoginResult>;
  register: (input: RegisterInput) => Promise<RegisterResult>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function hydrateAuth() {
      try {
        const session = await authService.restoreSession();
        if (active) setUser(session);
      } catch (error) {
        console.warn('Failed to restore auth session:', error);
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
      try {
        const response = await authService.login({ email, password });
        setUser(response.user);
        return { ok: true, user: response.user };
      } catch (error) {
        if (error instanceof ApiError) {
          const field =
            error.field === 'email' || error.field === 'password'
              ? error.field
              : 'general';
          return { ok: false, field, message: error.message };
        }
        return {
          ok: false,
          field: 'general',
          message: 'Unable to sign in right now. Please try again.',
        };
      }
    },
    []
  );

  const register = useCallback(
    async (input: RegisterInput): Promise<RegisterResult> => {
      try {
        const response = await authService.register(input);
        setUser(response.user);
        return { ok: true, user: response.user };
      } catch (error) {
        if (error instanceof ApiError) {
          const field = error.field === 'email' ? 'email' : 'general';
          return { ok: false, field, message: error.message };
        }
        return {
          ok: false,
          field: 'general',
          message: 'Unable to create account right now. Please try again.',
        };
      }
    },
    []
  );

  const logout = useCallback(async () => {
    setUser(null);
    try {
      await authService.logout();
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
