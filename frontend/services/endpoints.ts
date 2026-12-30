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
    DIET_PLAN: (id: string) => `/users/${id}/diet-plan`,
    CREATE: '/user/create',
  },
  PAYMENTS: {
    LIST: '/payments',
    BY_USER: (id: string) => `/payments/user/${id}`,
    CREATE: (id: string) => `/payments/create/${id}`,
  },
  NOTIFICATIONS: {
    STATUS: '/notifications/status',
    SEND: (id: string) => `/notifications/send/${id}`,
    SEND_BULK: '/notifications/send-bulk',
  },
} as const;
