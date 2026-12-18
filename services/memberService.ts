import AsyncStorage from '@react-native-async-storage/async-storage';
import { MOCK_MEMBERS } from '../data/mockMembers';
import {
  CreateMemberDTO,
  DietPlan,
  Member,
  PaymentRecord,
  RecordPaymentDTO,
  RecordPaymentResponseDTO,
  RenewMemberDTO,
  UpdateMemberDTO,
} from '../data/types';
import { ApiError, apiRequest } from './apiClient';
import { ENV, STORAGE_KEYS } from './config';

export interface IMemberService {
  fetchAll(): Promise<{ members: Member[]; payments: PaymentRecord[] }>;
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
  resetMockData(): Promise<{ members: Member[]; payments: PaymentRecord[] }>;
}

function createSeedPayments(seedMembers: Member[]): PaymentRecord[] {
  return seedMembers
    .filter((m) => m.amountPaid > 0)
    .map((m, index) => ({
      id: `pay-seed-${m.id}`,
      memberId: m.id,
      amount: m.amountPaid,
      date: m.startDate,
      mode: index % 2 === 0 ? 'UPI' : 'Cash',
      note: 'Initial membership payment',
    }));
}

async function readMembersAndPayments(): Promise<{
  members: Member[];
  payments: PaymentRecord[];
}> {
  const [membersRaw, paymentsRaw] = await Promise.all([
    AsyncStorage.getItem(STORAGE_KEYS.MEMBERS),
    AsyncStorage.getItem(STORAGE_KEYS.PAYMENTS),
  ]);

  let members = MOCK_MEMBERS;
  if (membersRaw) {
    const parsed = JSON.parse(membersRaw) as Member[];
    if (Array.isArray(parsed)) members = parsed;
  } else {
    await AsyncStorage.setItem(
      STORAGE_KEYS.MEMBERS,
      JSON.stringify(MOCK_MEMBERS)
    );
  }

  let payments: PaymentRecord[];
  if (paymentsRaw) {
    const parsed = JSON.parse(paymentsRaw) as PaymentRecord[];
    payments = Array.isArray(parsed) ? parsed : createSeedPayments(members);
  } else {
    payments = createSeedPayments(members);
    await AsyncStorage.setItem(
      STORAGE_KEYS.PAYMENTS,
      JSON.stringify(payments)
    );
  }

  return { members, payments };
}

/**
 * Local AsyncStorage implementation (used when ENV.USE_MOCK_API === true).
 */
class MockMemberService implements IMemberService {
  async fetchAll(): Promise<{ members: Member[]; payments: PaymentRecord[] }> {
    return readMembersAndPayments();
  }

  async createMember(payload: CreateMemberDTO): Promise<{
    member: Member;
    initialPayment?: PaymentRecord;
  }> {
    const { members, payments } = await readMembersAndPayments();
    const nowIso = new Date().toISOString();

    const newMember: Member = {
      id: `m-${Date.now()}`,
      name: payload.name,
      phone: payload.phone,
      email: payload.email,
      address: payload.address,
      plan: payload.plan,
      totalFee: payload.totalFee,
      amountPaid: payload.amountPaid,
      startDate: payload.startDate,
      expiryDate: payload.expiryDate,
      dietPlan: {
        breakfast: '',
        lunch: '',
        snack: '',
        dinner: '',
        notes: '',
      },
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const nextMembers = [newMember, ...members];
    let initialPayment: PaymentRecord | undefined;
    let nextPayments = payments;

    if (newMember.amountPaid > 0) {
      initialPayment = {
        id: `pay-${Date.now()}`,
        memberId: newMember.id,
        amount: newMember.amountPaid,
        date: newMember.startDate,
        mode: payload.initialPaymentMode ?? 'Cash',
        note: 'Initial membership payment',
        createdAt: nowIso,
      };
      nextPayments = [initialPayment, ...payments];
    }

    await Promise.all([
      AsyncStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(nextMembers)),
      AsyncStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(nextPayments)),
    ]);

    return { member: newMember, initialPayment };
  }

  async updateMember(id: string, payload: UpdateMemberDTO): Promise<Member> {
    const { members } = await readMembersAndPayments();
    const target = members.find((m) => m.id === id);
    if (!target) {
      throw new ApiError('Member not found', 404);
    }

    const updated: Member = {
      ...target,
      ...payload,
      id: target.id,
      updatedAt: new Date().toISOString(),
    };

    const nextMembers = members.map((m) => (m.id === id ? updated : m));
    await AsyncStorage.setItem(
      STORAGE_KEYS.MEMBERS,
      JSON.stringify(nextMembers)
    );

    return updated;
  }

  async deleteMember(id: string): Promise<void> {
    const { members, payments } = await readMembersAndPayments();
    const nextMembers = members.filter((m) => m.id !== id);
    const nextPayments = payments.filter((p) => p.memberId !== id);

    await Promise.all([
      AsyncStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(nextMembers)),
      AsyncStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(nextPayments)),
    ]);
  }

  async renewMember(
    id: string,
    payload: RenewMemberDTO
  ): Promise<{ member: Member; payment?: PaymentRecord }> {
    const { members, payments } = await readMembersAndPayments();
    const target = members.find((m) => m.id === id);
    if (!target) {
      throw new ApiError('Member not found', 404);
    }

    const nowIso = new Date().toISOString();
    const renewed: Member = {
      ...target,
      plan: payload.plan,
      startDate: payload.startDate,
      expiryDate: payload.expiryDate,
      totalFee: payload.totalFee,
      amountPaid: payload.amountPaid,
      updatedAt: nowIso,
    };

    const nextMembers = members.map((m) => (m.id === id ? renewed : m));
    let payment: PaymentRecord | undefined;
    let nextPayments = payments;

    if (payload.amountPaid > 0) {
      payment = {
        id: `pay-${Date.now()}`,
        memberId: id,
        amount: payload.amountPaid,
        date: payload.startDate,
        mode: payload.mode ?? 'UPI',
        note: `${payload.plan} renewal`,
        createdAt: nowIso,
      };
      nextPayments = [payment, ...payments];
    }

    await Promise.all([
      AsyncStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(nextMembers)),
      AsyncStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(nextPayments)),
    ]);

    return { member: renewed, payment };
  }

  async updateDietPlan(id: string, dietPlan: DietPlan): Promise<Member> {
    return this.updateMember(id, { dietPlan });
  }

  async recordPayment(
    payload: RecordPaymentDTO
  ): Promise<RecordPaymentResponseDTO> {
    const { members, payments } = await readMembersAndPayments();
    const target = members.find((m) => m.id === payload.memberId);
    if (!target) {
      throw new ApiError('Member not found', 404);
    }

    const due = Math.max(0, target.totalFee - target.amountPaid);
    if (payload.amount <= 0) {
      throw new ApiError('Payment amount must be greater than 0', 400, {
        field: 'amount',
      });
    }
    if (payload.amount > due) {
      throw new ApiError(
        `Amount cannot exceed due balance (₹${due.toLocaleString('en-IN')})`,
        400,
        { field: 'amount' }
      );
    }

    const nowIso = new Date().toISOString();
    const updatedMember: Member = {
      ...target,
      amountPaid: Math.min(target.totalFee, target.amountPaid + payload.amount),
      updatedAt: nowIso,
    };

    const newPayment: PaymentRecord = {
      id: `pay-${Date.now()}`,
      memberId: payload.memberId,
      amount: payload.amount,
      date: payload.date,
      mode: payload.mode,
      note: payload.note,
      createdAt: nowIso,
    };

    const nextMembers = members.map((m) =>
      m.id === payload.memberId ? updatedMember : m
    );
    const nextPayments = [newPayment, ...payments];

    await Promise.all([
      AsyncStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(nextMembers)),
      AsyncStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(nextPayments)),
    ]);

    return { payment: newPayment, member: updatedMember };
  }

  async resetMockData(): Promise<{
    members: Member[];
    payments: PaymentRecord[];
  }> {
    const payments = createSeedPayments(MOCK_MEMBERS);
    await Promise.all([
      AsyncStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(MOCK_MEMBERS)),
      AsyncStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(payments)),
    ]);
    return { members: MOCK_MEMBERS, payments };
  }
}

/**
 * REST API implementation (used when ENV.USE_MOCK_API === false).
 * Expected endpoints:
 * - GET    /members                  -> { members: Member[], payments?: PaymentRecord[] }
 * - GET    /payments                 -> { payments: PaymentRecord[] } (if not bundled in /members)
 * - POST   /members                  -> { member: Member, initialPayment?: PaymentRecord }
 * - PUT    /members/:id              -> { member: Member }
 * - DELETE /members/:id              -> void
 * - POST   /members/:id/renew        -> { member: Member, payment?: PaymentRecord }
 * - PUT    /members/:id/diet-plan    -> { member: Member }
 * - POST   /payments                 -> RecordPaymentResponseDTO
 */
class HttpMemberService implements IMemberService {
  async fetchAll(): Promise<{ members: Member[]; payments: PaymentRecord[] }> {
    const [membersRes, paymentsRes] = await Promise.all([
      apiRequest<{ members: Member[] }>('/members'),
      apiRequest<{ payments: PaymentRecord[] }>('/payments'),
    ]);
    return {
      members: membersRes.members,
      payments: paymentsRes.payments,
    };
  }

  async createMember(payload: CreateMemberDTO): Promise<{
    member: Member;
    initialPayment?: PaymentRecord;
  }> {
    return apiRequest('/members', {
      method: 'POST',
      body: payload,
    });
  }

  async updateMember(id: string, payload: UpdateMemberDTO): Promise<Member> {
    const res = await apiRequest<{ member: Member }>(`/members/${id}`, {
      method: 'PUT',
      body: payload,
    });
    return res.member;
  }

  async deleteMember(id: string): Promise<void> {
    await apiRequest(`/members/${id}`, { method: 'DELETE' });
  }

  async renewMember(
    id: string,
    payload: RenewMemberDTO
  ): Promise<{ member: Member; payment?: PaymentRecord }> {
    return apiRequest(`/members/${id}/renew`, {
      method: 'POST',
      body: payload,
    });
  }

  async updateDietPlan(id: string, dietPlan: DietPlan): Promise<Member> {
    const res = await apiRequest<{ member: Member }>(
      `/members/${id}/diet-plan`,
      {
        method: 'PUT',
        body: dietPlan,
      }
    );
    return res.member;
  }

  async recordPayment(
    payload: RecordPaymentDTO
  ): Promise<RecordPaymentResponseDTO> {
    return apiRequest<RecordPaymentResponseDTO>('/payments', {
      method: 'POST',
      body: payload,
    });
  }

  async resetMockData(): Promise<{
    members: Member[];
    payments: PaymentRecord[];
  }> {
    throw new ApiError('resetMockData is only available in mock mode', 400);
  }
}

export const memberService: IMemberService = ENV.USE_MOCK_API
  ? new MockMemberService()
  : new HttpMemberService();
