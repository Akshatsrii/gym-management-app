export type MembershipPlan =
  | '1 Month'
  | '3 Months'
  | '6 Months'
  | '1 Year'
  | 'Girls Offer'
  | 'Personal Training'
  | (string & {});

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
  dateOfBirth?: string; // YYYY-MM-DD
  planId?: string;
  plan: MembershipPlan;
  totalFee: number;
  amountPaid: number;
  startDate: string; // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD
  dietPlan: DietPlan;
  createdAt?: string;
  updatedAt?: string;
}

export interface PlanOption {
  id: string;
  name: MembershipPlan;
  duration: number;
  durationType: 'day' | 'month' | 'year';
  price: number;
  isActive: boolean;
}

export type UserRole = 'admin';

export interface UserAccount {
  id: string;
  name: string;
  phone: string;
  email: string;
  password: string;
  role: UserRole;
}

export type AuthSession = Omit<UserAccount, 'password'>;

export type PaymentMode = 'Cash' | 'UPI';

export interface PaymentRecord {
  id: string;
  memberId: string;
  planId?: string;
  amount: number;
  remainingAmount?: number;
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
  dateOfBirth?: string;
  planId?: string;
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


