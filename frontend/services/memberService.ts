import AsyncStorage from '@react-native-async-storage/async-storage';
import { MOCK_MEMBERS } from '../data/mockMembers';
import { PLAN_CATALOG } from '../data/plans';
import {
  CreateMemberDTO,
  DietPlan,
  Member,
  MembershipPlan,
  PaymentMode,
  PaymentRecord,
  PlanOption,
  RecordPaymentDTO,
  RecordPaymentResponseDTO,
  RenewMemberDTO,
  UpdateMemberDTO,
} from '../data/types';
import {
  addDays,
  addMonths,
  computeExpiryDate,
  parseISODate,
  toISODate,
} from '../utils/date';
import { ApiError, apiRequest } from './apiClient';
import { ENV, STORAGE_KEYS } from './config';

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

const DEFAULT_PLANS = PLAN_CATALOG;

const DEFAULT_MOCK_PLANS: PlanOption[] = DEFAULT_PLANS.map((p, idx) => ({
  ...p,
  id: `plan-${idx + 1}`,
}));

const EMPTY_DIET: DietPlan = {
  breakfast: '',
  lunch: '',
  snack: '',
  dinner: '',
  notes: '',
};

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
  async fetchAll(): Promise<{
    members: Member[];
    payments: PaymentRecord[];
    plans: PlanOption[];
  }> {
    const data = await readMembersAndPayments();
    return { ...data, plans: DEFAULT_MOCK_PLANS };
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
      dateOfBirth: payload.dateOfBirth,
      planId: payload.planId,
      plan: payload.plan,
      totalFee: payload.totalFee,
      amountPaid: payload.amountPaid,
      startDate: payload.startDate,
      expiryDate: payload.expiryDate,
      dietPlan: { ...EMPTY_DIET },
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
    plans: PlanOption[];
  }> {
    const payments = createSeedPayments(MOCK_MEMBERS);
    await Promise.all([
      AsyncStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(MOCK_MEMBERS)),
      AsyncStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(payments)),
    ]);
    return {
      members: MOCK_MEMBERS,
      payments,
      plans: DEFAULT_MOCK_PLANS,
    };
  }
}

// ============================================================================
// Gym_backend HTTP Adapter Types & Helpers
// ============================================================================

interface BackendPlanDTO {
  _id: string;
  name: string;
  duration: number;
  durationType: 'day' | 'month' | 'year';
  price: number;
  isActive: boolean;
}

interface BackendUserDTO {
  _id: string;
  name: string;
  email: string;
  Mobile: string;
  DateOfBirth: string;
  DateOfJoining: string;
  plan: string | null;
  payments: string[];
  createdAt?: string;
  updatedAt?: string;
}

interface BackendPaymentDTO {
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

function normalizePlanName(name?: string): MembershipPlan {
  const raw = (name || '').trim();
  const lower = raw.toLowerCase();
  if (lower.includes('girl')) return 'Girls Offer';
  if (lower.includes('personal') || lower === 'pt') return 'Personal Training';
  if (lower.includes('6') && lower.includes('month')) return '6 Months';
  if (lower.includes('3') || lower.includes('quarter')) return '3 Months';
  if (lower.includes('year') || lower.includes('12')) return '1 Year';
  if (lower.includes('1') || lower.includes('month')) return '1 Month';
  return raw || '1 Month';
}

function toPlanOption(dto: BackendPlanDTO): PlanOption {
  return {
    id: String(dto._id),
    name: normalizePlanName(dto.name),
    duration: Number(dto.duration),
    durationType: dto.durationType,
    price: Number(dto.price),
    isActive: dto.isActive,
  };
}

function computeBackendExpiry(startDate: string, plan?: PlanOption): string {
  if (!plan) return computeExpiryDate(startDate, 'Monthly');
  const start = parseISODate(startDate);
  if (plan.durationType === 'day') {
    return toISODate(addDays(start, plan.duration));
  }
  if (plan.durationType === 'year') {
    return toISODate(addMonths(start, plan.duration * 12));
  }
  return toISODate(addMonths(start, plan.duration));
}

function toPaymentRecord(dto: BackendPaymentDTO): PaymentRecord {
  const dateStr = dto.paymentDate || dto.createdAt || toISODate(new Date());
  const mode: PaymentMode =
    String(dto.paymentMethod).toUpperCase() === 'UPI' ? 'UPI' : 'Cash';

  return {
    id: String(dto._id),
    memberId: dto.user ? String(dto.user) : '',
    amount: Number(dto.amountPaid),
    date: toISODate(parseISODate(dateStr)),
    mode,
    createdAt: dto.createdAt,
  };
}

async function readOverlayMap<T>(key: string): Promise<Record<string, T>> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Record<string, T>) : {};
  } catch {
    return {};
  }
}

async function writeOverlayEntry<T>(
  key: string,
  id: string,
  value: T
): Promise<void> {
  const map = await readOverlayMap<T>(key);
  map[id] = value;
  await AsyncStorage.setItem(key, JSON.stringify(map));
}

async function removeOverlayEntry(key: string, id: string): Promise<void> {
  const map = await readOverlayMap<unknown>(key);
  if (id in map) {
    delete map[id];
    await AsyncStorage.setItem(key, JSON.stringify(map));
  }
}

function mapUserToMember(
  user: BackendUserDTO,
  plans: PlanOption[],
  payments: PaymentRecord[],
  dietMap: Record<string, DietPlan>,
  addressMap: Record<string, string>
): Member {
  const matchedPlan = plans.find((p) => p.id === user.plan);
  const startDate = user.DateOfJoining
    ? toISODate(parseISODate(user.DateOfJoining))
    : toISODate(new Date());
  const dateOfBirth = user.DateOfBirth
    ? toISODate(parseISODate(user.DateOfBirth))
    : undefined;
  const planName = matchedPlan?.name ?? 'Monthly';
  const totalFee = matchedPlan?.price ?? 0;

  const userPaid = payments
    .filter((p) => p.memberId === String(user._id))
    .reduce((sum, p) => sum + p.amount, 0);

  return {
    id: String(user._id),
    name: user.name,
    phone: user.Mobile,
    email: user.email,
    address: addressMap[String(user._id)] ?? '',
    dateOfBirth,
    planId: matchedPlan?.id ?? (user.plan || undefined),
    plan: planName,
    totalFee,
    amountPaid: totalFee > 0 ? Math.min(totalFee, userPaid) : userPaid,
    startDate,
    expiryDate: computeBackendExpiry(startDate, matchedPlan),
    dietPlan: dietMap[String(user._id)] ?? { ...EMPTY_DIET },
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

/**
 * REST API implementation connected to Gym_backend.
 * Endpoints used:
 * - GET    /api/plans
 * - POST   /api/addPlan
 * - GET    /api/users?page=1&limit=500
 * - GET    /api/users/:id
 * - POST   /api/user/create
 * - PUT    /api/users/:id
 * - DELETE /api/users/:id
 * - GET    /api/payments
 * - POST   /api/payments/create/:id
 */
class HttpMemberService implements IMemberService {
  private async ensurePlans(): Promise<PlanOption[]> {
    const rawPlans = await apiRequest<BackendPlanDTO[]>('/plans');
    const existing = (Array.isArray(rawPlans) ? rawPlans : []).map(toPlanOption);

    const missing = DEFAULT_PLANS.filter(
      (tpl) =>
        !existing.some(
          (p) => p.name.toLowerCase() === tpl.name.toLowerCase()
        )
    );

    if (missing.length > 0) {
      const created = await Promise.all(
        missing.map((plan) =>
          apiRequest<BackendPlanDTO>('/addPlan', {
            method: 'POST',
            body: plan,
          })
        )
      );
      return [...existing, ...created.map(toPlanOption)];
    }

    return existing;
  }

  private async resolvePlanId(
    planName?: MembershipPlan,
    explicitId?: string
  ): Promise<{ planId: string; plans: PlanOption[] }> {
    const plans = await this.ensurePlans();
    if (explicitId && plans.some((p) => p.id === explicitId)) {
      return { planId: explicitId, plans };
    }
    const targetName = planName ?? '1 Month';
    const match = plans.find((p) => p.name === targetName);
    if (match) {
      return { planId: match.id, plans };
    }

    const template =
      DEFAULT_PLANS.find((p) => p.name === targetName) ?? DEFAULT_PLANS[0];
    const created = await apiRequest<BackendPlanDTO>('/addPlan', {
      method: 'POST',
      body: template,
    });
    const option = toPlanOption(created);
    return { planId: option.id, plans: [option, ...plans] };
  }

  async fetchAll(): Promise<{
    members: Member[];
    payments: PaymentRecord[];
    plans: PlanOption[];
  }> {
    const [plans, usersRes, paymentsRes, dietMap, addressMap] =
      await Promise.all([
        this.ensurePlans(),
        apiRequest<{ users: BackendUserDTO[]; totalPages: number }>(
          '/users?page=1&limit=500'
        ),
        apiRequest<{ success: boolean; data: BackendPaymentDTO[] }>('/payments'),
        readOverlayMap<DietPlan>(STORAGE_KEYS.DIET_OVERLAYS),
        readOverlayMap<string>(STORAGE_KEYS.ADDRESS_OVERLAYS),
      ]);

    const payments = (paymentsRes.data ?? []).map(toPaymentRecord);
    const members = (usersRes.users ?? []).map((u) =>
      mapUserToMember(u, plans, payments, dietMap, addressMap)
    );

    return { members, payments, plans };
  }

  async createMember(payload: CreateMemberDTO): Promise<{
    member: Member;
    initialPayment?: PaymentRecord;
  }> {
    const { planId, plans } = await this.resolvePlanId(
      payload.plan,
      payload.planId
    );

    const createdUser = await apiRequest<BackendUserDTO>('/user/create', {
      method: 'POST',
      body: {
        name: payload.name,
        email: payload.email,
        Mobile: payload.phone,
        DateOfBirth: payload.dateOfBirth || '1998-01-01',
        DateOfJoining: payload.startDate,
        plan: planId,
      },
    });

    if (payload.address.trim()) {
      await writeOverlayEntry(
        STORAGE_KEYS.ADDRESS_OVERLAYS,
        String(createdUser._id),
        payload.address.trim()
      );
    }

    const payments: PaymentRecord[] = [];
    let initialPayment: PaymentRecord | undefined;

    if (payload.amountPaid > 0) {
      const paymentRes = await apiRequest<{
        success: boolean;
        data: BackendPaymentDTO;
      }>(`/payments/create/${createdUser._id}`, {
        method: 'POST',
        body: {
          amount: payload.amountPaid,
          type: (payload.initialPaymentMode || 'Cash').toUpperCase(),
        },
      });
      initialPayment = toPaymentRecord(paymentRes.data);
      payments.push(initialPayment);
    }

    const [dietMap, addressMap] = await Promise.all([
      readOverlayMap<DietPlan>(STORAGE_KEYS.DIET_OVERLAYS),
      readOverlayMap<string>(STORAGE_KEYS.ADDRESS_OVERLAYS),
    ]);

    return {
      member: mapUserToMember(
        createdUser,
        plans,
        payments,
        dietMap,
        addressMap
      ),
      initialPayment,
    };
  }

  async updateMember(id: string, payload: UpdateMemberDTO): Promise<Member> {
    const updateBody: Record<string, unknown> = {};
    if (payload.name !== undefined) updateBody.name = payload.name;
    if (payload.email !== undefined) updateBody.email = payload.email;
    if (payload.phone !== undefined) updateBody.Mobile = payload.phone;
    if (payload.dateOfBirth !== undefined) {
      updateBody.DateOfBirth = payload.dateOfBirth;
    }
    if (payload.startDate !== undefined) {
      updateBody.DateOfJoining = payload.startDate;
    }

    let plans: PlanOption[];
    if (payload.plan !== undefined || payload.planId !== undefined) {
      const resolved = await this.resolvePlanId(payload.plan, payload.planId);
      updateBody.plan = resolved.planId;
      plans = resolved.plans;
    } else {
      plans = await this.ensurePlans();
    }

    if (payload.address !== undefined) {
      await writeOverlayEntry(
        STORAGE_KEYS.ADDRESS_OVERLAYS,
        id,
        payload.address.trim()
      );
    }
    if (payload.dietPlan !== undefined) {
      await writeOverlayEntry(
        STORAGE_KEYS.DIET_OVERLAYS,
        id,
        payload.dietPlan
      );
    }

    const [updatedUser, paymentsRes, dietMap, addressMap] = await Promise.all([
      apiRequest<BackendUserDTO>(`/users/${id}`, {
        method: 'PUT',
        body: updateBody,
      }),
      apiRequest<{ success: boolean; data: BackendPaymentDTO[] }>('/payments'),
      readOverlayMap<DietPlan>(STORAGE_KEYS.DIET_OVERLAYS),
      readOverlayMap<string>(STORAGE_KEYS.ADDRESS_OVERLAYS),
    ]);

    const payments = (paymentsRes.data ?? []).map(toPaymentRecord);
    return mapUserToMember(updatedUser, plans, payments, dietMap, addressMap);
  }

  async deleteMember(id: string): Promise<void> {
    await apiRequest(`/users/${id}`, { method: 'DELETE' });
    await Promise.all([
      removeOverlayEntry(STORAGE_KEYS.DIET_OVERLAYS, id),
      removeOverlayEntry(STORAGE_KEYS.ADDRESS_OVERLAYS, id),
    ]);
  }

  async renewMember(
    id: string,
    payload: RenewMemberDTO
  ): Promise<{ member: Member; payment?: PaymentRecord }> {
    const { planId, plans } = await this.resolvePlanId(payload.plan);

    const updatedUser = await apiRequest<BackendUserDTO>(`/users/${id}`, {
      method: 'PUT',
      body: {
        DateOfJoining: payload.startDate,
        plan: planId,
      },
    });

    let payment: PaymentRecord | undefined;
    if (payload.amountPaid > 0) {
      const paymentRes = await apiRequest<{
        success: boolean;
        data: BackendPaymentDTO;
      }>(`/payments/create/${id}`, {
        method: 'POST',
        body: {
          amount: payload.amountPaid,
          type: (payload.mode || 'UPI').toUpperCase(),
        },
      });
      payment = toPaymentRecord(paymentRes.data);
    }

    const [paymentsRes, dietMap, addressMap] = await Promise.all([
      apiRequest<{ success: boolean; data: BackendPaymentDTO[] }>('/payments'),
      readOverlayMap<DietPlan>(STORAGE_KEYS.DIET_OVERLAYS),
      readOverlayMap<string>(STORAGE_KEYS.ADDRESS_OVERLAYS),
    ]);

    const payments = (paymentsRes.data ?? []).map(toPaymentRecord);
    return {
      member: mapUserToMember(updatedUser, plans, payments, dietMap, addressMap),
      payment,
    };
  }

  async updateDietPlan(id: string, dietPlan: DietPlan): Promise<Member> {
    await writeOverlayEntry(STORAGE_KEYS.DIET_OVERLAYS, id, dietPlan);

    const [plans, user, paymentsRes, dietMap, addressMap] = await Promise.all([
      this.ensurePlans(),
      apiRequest<BackendUserDTO>(`/users/${id}`),
      apiRequest<{ success: boolean; data: BackendPaymentDTO[] }>('/payments'),
      readOverlayMap<DietPlan>(STORAGE_KEYS.DIET_OVERLAYS),
      readOverlayMap<string>(STORAGE_KEYS.ADDRESS_OVERLAYS),
    ]);

    const payments = (paymentsRes.data ?? []).map(toPaymentRecord);
    return mapUserToMember(user, plans, payments, dietMap, addressMap);
  }

  async recordPayment(
    payload: RecordPaymentDTO
  ): Promise<RecordPaymentResponseDTO> {
    const paymentRes = await apiRequest<{
      success: boolean;
      data: BackendPaymentDTO;
    }>(`/payments/create/${payload.memberId}`, {
      method: 'POST',
      body: {
        amount: payload.amount,
        type: payload.mode.toUpperCase(),
      },
    });

    const [plans, user, paymentsRes, dietMap, addressMap] = await Promise.all([
      this.ensurePlans(),
      apiRequest<BackendUserDTO>(`/users/${payload.memberId}`),
      apiRequest<{ success: boolean; data: BackendPaymentDTO[] }>('/payments'),
      readOverlayMap<DietPlan>(STORAGE_KEYS.DIET_OVERLAYS),
      readOverlayMap<string>(STORAGE_KEYS.ADDRESS_OVERLAYS),
    ]);

    const payments = (paymentsRes.data ?? []).map(toPaymentRecord);
    return {
      payment: toPaymentRecord(paymentRes.data),
      member: mapUserToMember(user, plans, payments, dietMap, addressMap),
    };
  }

  async resetMockData(): Promise<{
    members: Member[];
    payments: PaymentRecord[];
    plans: PlanOption[];
  }> {
    throw new ApiError('resetMockData is only available in mock mode', 400);
  }
}

export const memberService: IMemberService = ENV.USE_MOCK_API
  ? new MockMemberService()
  : new HttpMemberService();
