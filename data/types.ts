export type MembershipPlan = 'Monthly' | 'Quarterly' | 'Yearly';

export interface DietPlan {
  breakfast: string;
  lunch: string;
  snack: string;
  dinner: string;
  notes: string;
}

export interface Member {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  plan: MembershipPlan;
  totalFee: number;
  amountPaid: number;
  startDate: string;
  expiryDate: string;
  dietPlan: DietPlan;
}

export type UserRole = 'admin' | 'member';

export interface UserAccount {
  id: string;
  name: string;
  phone: string;
  email: string;
  password: string;
  role: UserRole;
  memberId?: string;
}

export type AuthSession = Omit<UserAccount, 'password'>;

export type PaymentMode = 'Cash' | 'UPI';

export interface PaymentRecord {
  id: string;
  memberId: string;
  amount: number;
  date: string;
  mode: PaymentMode;
  note?: string;
}

