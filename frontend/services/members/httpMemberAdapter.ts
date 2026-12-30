import { PLAN_CATALOG } from '../../data/plans';
import {
  CreateMemberDTO,
  DietPlan,
  Member,
  MembershipPlan,
  PaymentRecord,
  PlanOption,
  RecordPaymentDTO,
  RecordPaymentResponseDTO,
  RenewMemberDTO,
  UpdateMemberDTO,
} from '../../data/types';
import { ApiError, apiRequest } from '../apiClient';
import { STORAGE_KEYS } from '../config';
import { ENDPOINTS } from '../endpoints';
import {
  mapUserToMember,
  readOverlayMap,
  removeOverlayEntry,
  toPaymentRecord,
  toPlanOption,
  writeOverlayEntry,
} from './mappers';
import {
  BackendPaymentDTO,
  BackendPlanDTO,
  BackendUserDTO,
  IMemberService,
} from './types';

/** REST API member & payment adapter connected to Gym_backend. */
export class HttpMemberService implements IMemberService {
  private async ensurePlans(): Promise<PlanOption[]> {
    const rawPlans = await apiRequest<BackendPlanDTO[]>(ENDPOINTS.PLANS.LIST);
    const existing = (Array.isArray(rawPlans) ? rawPlans : []).map(
      toPlanOption
    );

    const missing = PLAN_CATALOG.filter(
      (tpl) =>
        !existing.some(
          (p) => p.name.toLowerCase() === tpl.name.toLowerCase()
        )
    );

    if (missing.length > 0) {
      const created = await Promise.all(
        missing.map((plan) =>
          apiRequest<BackendPlanDTO>(ENDPOINTS.PLANS.CREATE, {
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
      PLAN_CATALOG.find((p) => p.name === targetName) ?? PLAN_CATALOG[0];
    const created = await apiRequest<BackendPlanDTO>(ENDPOINTS.PLANS.CREATE, {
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
          ENDPOINTS.USERS.LIST
        ),
        apiRequest<{ success: boolean; data: BackendPaymentDTO[] }>(
          ENDPOINTS.PAYMENTS.LIST
        ),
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

    const createdUser = await apiRequest<BackendUserDTO>(
      ENDPOINTS.USERS.CREATE,
      {
        method: 'POST',
        body: {
          name: payload.name,
          email: payload.email,
          Mobile: payload.phone,
          DateOfBirth: payload.dateOfBirth || '1998-01-01',
          DateOfJoining: payload.startDate,
          plan: planId,
        },
      }
    );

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
      }>(ENDPOINTS.PAYMENTS.CREATE(String(createdUser._id)), {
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
      member: mapUserToMember(createdUser, plans, payments, dietMap, addressMap),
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
      apiRequest<BackendUserDTO>(ENDPOINTS.USERS.BY_ID(id), {
        method: 'PUT',
        body: updateBody,
      }),
      apiRequest<{ success: boolean; data: BackendPaymentDTO[] }>(
        ENDPOINTS.PAYMENTS.LIST
      ),
      readOverlayMap<DietPlan>(STORAGE_KEYS.DIET_OVERLAYS),
      readOverlayMap<string>(STORAGE_KEYS.ADDRESS_OVERLAYS),
    ]);

    const payments = (paymentsRes.data ?? []).map(toPaymentRecord);
    return mapUserToMember(updatedUser, plans, payments, dietMap, addressMap);
  }

  async deleteMember(id: string): Promise<void> {
    await apiRequest(ENDPOINTS.USERS.BY_ID(id), { method: 'DELETE' });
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

    const updatedUser = await apiRequest<BackendUserDTO>(
      ENDPOINTS.USERS.BY_ID(id),
      {
        method: 'PUT',
        body: {
          DateOfJoining: payload.startDate,
          plan: planId,
        },
      }
    );

    let payment: PaymentRecord | undefined;
    if (payload.amountPaid > 0) {
      const paymentRes = await apiRequest<{
        success: boolean;
        data: BackendPaymentDTO;
      }>(ENDPOINTS.PAYMENTS.CREATE(id), {
        method: 'POST',
        body: {
          amount: payload.amountPaid,
          type: (payload.mode || 'UPI').toUpperCase(),
          isRenewal: true,
        },
      });
      payment = toPaymentRecord(paymentRes.data);
    }

    const [paymentsRes, dietMap, addressMap] = await Promise.all([
      apiRequest<{ success: boolean; data: BackendPaymentDTO[] }>(
        ENDPOINTS.PAYMENTS.LIST
      ),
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

    const [plans, dietRes, paymentsRes, dietMap, addressMap] = await Promise.all([
      this.ensurePlans(),
      apiRequest<{ success?: boolean; data?: BackendUserDTO } | BackendUserDTO>(
        ENDPOINTS.USERS.DIET_PLAN(id),
        {
          method: 'PUT',
          body: { dietPlan },
        }
      ),
      apiRequest<{ success: boolean; data: BackendPaymentDTO[] }>(
        ENDPOINTS.PAYMENTS.LIST
      ),
      readOverlayMap<DietPlan>(STORAGE_KEYS.DIET_OVERLAYS),
      readOverlayMap<string>(STORAGE_KEYS.ADDRESS_OVERLAYS),
    ]);

    const user =
      'data' in dietRes && dietRes.data
        ? dietRes.data
        : (dietRes as BackendUserDTO);
    const payments = (paymentsRes.data ?? []).map(toPaymentRecord);
    return mapUserToMember(user, plans, payments, dietMap, addressMap);
  }

  async recordPayment(
    payload: RecordPaymentDTO
  ): Promise<RecordPaymentResponseDTO> {
    const paymentRes = await apiRequest<{
      success: boolean;
      data: BackendPaymentDTO;
    }>(ENDPOINTS.PAYMENTS.CREATE(payload.memberId), {
      method: 'POST',
      body: {
        amount: payload.amount,
        type: payload.mode.toUpperCase(),
      },
    });

    const [plans, user, paymentsRes, dietMap, addressMap] = await Promise.all([
      this.ensurePlans(),
      apiRequest<BackendUserDTO>(ENDPOINTS.USERS.BY_ID(payload.memberId)),
      apiRequest<{ success: boolean; data: BackendPaymentDTO[] }>(
        ENDPOINTS.PAYMENTS.LIST
      ),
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
