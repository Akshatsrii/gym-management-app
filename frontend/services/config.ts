/**
 * Backend Environment & Storage Configuration
 *
 * Connected to Gym_backend (Express + PostgreSQL on port 3000, mounted at /api).
 * Set `USE_MOCK_API = true` to fall back to offline AsyncStorage mock data.
 */
export const ENV = {
  USE_MOCK_API: false,
  API_BASE_URL:
    process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000/api',
  REQUEST_TIMEOUT_MS: 15000,
} as const;

export const STORAGE_KEYS = {
  ACCOUNTS: '@gym_accounts_v1',
  SESSION: '@gym_session_v1',
  AUTH_TOKEN: '@gym_auth_token_v1',
  MEMBERS: '@gym_members_v1',
  PAYMENTS: '@gym_payments_v1',
  DIET_OVERLAYS: '@gym_diet_overlays_v1',
  ADDRESS_OVERLAYS: '@gym_address_overlays_v1',
} as const;
