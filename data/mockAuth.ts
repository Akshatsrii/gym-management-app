import { UserAccount } from './types';

export const DEMO_ACCOUNTS: UserAccount[] = [
  {
    id: 'u-admin',
    name: 'Gym Admin',
    phone: '9999999999',
    email: 'admin@gym.com',
    password: 'admin123',
    role: 'admin',
  },
  {
    id: 'u-member',
    name: 'Aarav Sharma',
    phone: '9876543210',
    email: 'member@gym.com',
    password: 'member123',
    role: 'member',
    memberId: 'm-1',
  },
];
