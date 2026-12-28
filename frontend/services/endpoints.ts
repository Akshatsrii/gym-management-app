/**
 * Centralized Backend API Endpoint Registry.
 * Changing any backend route path only requires editing this single file.
 */
export const ENDPOINTS = {
  AUTH: {
    LOGIN: '/admin/login',
    SIGNUP: '/admin/signup',
  },
  PLANS: {
    LIST: '/plans',
    CREATE: '/addPlan',
  },
  USERS: {
    LIST: '/users?page=1&limit=500',
    BY_ID: (id: string) => `/users/${id}`,
    CREATE: '/user/create',
  },
  PAYMENTS: {
    LIST: '/payments',
    BY_USER: (id: string) => `/payments/user/${id}`,
    CREATE: (id: string) => `/payments/create/${id}`,
  },
} as const;
