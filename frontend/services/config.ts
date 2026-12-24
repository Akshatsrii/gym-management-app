/**
 * Backend Environment & Storage Configuration
 *
 * For the backend developer:
 * 1. Set `USE_MOCK_API = false` when connecting to your live API server.
 * 2. Update `API_BASE_URL` (or set EXPO_PUBLIC_API_URL in .env) to your server URL.
 * 3. See BACKEND_HANDOFF.md for exact endpoint contracts and payloads.
 */
export const ENV = {
  USE_MOCK_API: true,
  API_BASE_URL:
    process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1',
  REQUEST_TIMEOUT_MS: 15000,
} as const;

export const STORAGE_KEYS = {
  ACCOUNTS: '@gym_accounts_v1',
  SESSION: '@gym_session_v1',
  AUTH_TOKEN: '@gym_auth_token_v1',
  MEMBERS: '@gym_members_v1',
  PAYMENTS: '@gym_payments_v1',
} as const;
