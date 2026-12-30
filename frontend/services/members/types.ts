import {
  CreateMemberDTO,
  DietPlan,
  Member,
  PaymentRecord,
  PlanOption,
  RecordPaymentDTO,
  RecordPaymentResponseDTO,
  RenewMemberDTO,
  UpdateMemberDTO,
} from '../../data/types';

export interface IMemberService {
  fetchAll(): Promise<{
    members: Member[];
    payments: PaymentRecord[];
    plans: PlanOption[];
  }>;
  createMember(payload: CreateMemberDTO): Promise<{
    member: Member;
    initialPayment?: PaymentRecord;
  }>;
  updateMember(id: string, payload: UpdateMemberDTO): Promise<Member>;
  deleteMember(id: string): Promise<void>;
  renewMember(
    id: string,
    payload: RenewMemberDTO
  ): Promise<{ member: Member; payment?: PaymentRecord }>;
  updateDietPlan(id: string, dietPlan: DietPlan): Promise<Member>;
  recordPayment(payload: RecordPaymentDTO): Promise<RecordPaymentResponseDTO>;
  resetMockData(): Promise<{
    members: Member[];
    payments: PaymentRecord[];
    plans: PlanOption[];
  }>;
}

export interface BackendPlanDTO {
  _id: string;
  name: string;
  duration: number;
  durationType: 'day' | 'month' | 'year';
  price: number;
  isActive: boolean;
}

export interface BackendUserDTO {
  _id: string;
  name: string;
  email: string;
  Mobile: string;
  DateOfBirth: string;
  DateOfJoining: string;
  plan: string | null;
  dietPlan?: DietPlan;
  payments: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface BackendPaymentDTO {
  _id: string;
  amountPaid: number;
  remainingAmount: number;
  paymentDate: string;
  paymentMethod: 'CASH' | 'UPI';
  status: string;
  user: string | null;
  plan: string | null;
  createdAt?: string;
}
