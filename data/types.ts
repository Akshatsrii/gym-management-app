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
  startDate: string; // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD
  dietPlan: DietPlan;
  createdAt?: string;
  updatedAt?: string;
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
  date: string; // YYYY-MM-DD
  mode: PaymentMode;
  note?: string;
  createdAt?: string;
}

// ============================================================================
// Backend API Request / Response DTOs
// ============================================================================

export interface LoginRequestDTO {
  email: string;
  password: string;
}

export interface RegisterRequestDTO {
  name: string;
  phone: string;
  email: string;
  password: string;
}

export interface AuthResponseDTO {
  user: AuthSession;
  token: string;
}

export interface CreateMemberDTO {
  name: string;
  phone: string;
  email: string;
  address: string;
  plan: MembershipPlan;
  totalFee: number;
  amountPaid: number;
  startDate: string;
  expiryDate: string;
  initialPaymentMode?: PaymentMode;
}

export type UpdateMemberDTO = Partial<
  Omit<Member, 'id' | 'createdAt' | 'updatedAt'>
>;

export interface RenewMemberDTO {
  plan: MembershipPlan;
  startDate: string;
  expiryDate: string;
  totalFee: number;
  amountPaid: number;
  mode?: PaymentMode;
}

export interface RecordPaymentDTO {
  memberId: string;
  amount: number;
  date: string;
  mode: PaymentMode;
  note?: string;
}

export interface RecordPaymentResponseDTO {
  payment: PaymentRecord;
  member: Member;
}


