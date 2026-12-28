import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  CreateMemberDTO,
  DietPlan,
  Member,
  PaymentMode,
  PaymentRecord,
  PlanOption,
  RecordPaymentDTO,
  RenewMemberDTO,
  UpdateMemberDTO,
} from '../data/types';
import { memberService } from '../services';

export type RecordPaymentInput = RecordPaymentDTO;

interface MemberContextValue {
  members: Member[];
  payments: PaymentRecord[];
  plans: PlanOption[];
  isLoading: boolean;
  refreshData: () => Promise<void>;
  addMember: (
    member: Omit<Member, 'id' | 'dietPlan'> | Member,
    initialMode?: PaymentMode
  ) => Promise<Member>;
  updateMember: (member: Member) => Promise<Member>;
  deleteMember: (id: string) => Promise<void>;
  renewMember: (id: string, payload: RenewMemberDTO) => Promise<Member>;
  updateDietPlan: (id: string, dietPlan: DietPlan) => Promise<Member>;
  getMemberById: (id: string) => Member | undefined;
  recordPayment: (input: RecordPaymentDTO) => Promise<void>;
  getPaymentsForMember: (memberId: string) => PaymentRecord[];
  resetMockData: () => Promise<void>;
}

const MemberContext = createContext<MemberContextValue | undefined>(undefined);

export interface MemberProviderProps {
  children: React.ReactNode;
  isAuthenticated?: boolean;
  isAuthLoading?: boolean;
}

export function MemberProvider({
  children,
  isAuthenticated = false,
  isAuthLoading = false,
}: MemberProviderProps) {
  const [members, setMembers] = useState<Member[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const refreshData = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await memberService.fetchAll();
      setMembers(data.members);
      setPayments(data.payments);
      setPlans(data.plans);
    } catch (error) {
      console.warn('Failed to fetch members/payments:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthLoading) return;

    if (!isAuthenticated) {
      setMembers([]);
      setPayments([]);
      setPlans([]);
      setIsLoading(false);
      return;
    }

    refreshData();
  }, [isAuthenticated, isAuthLoading, refreshData]);

  const addMember = useCallback(
    async (
      input: Omit<Member, 'id' | 'dietPlan'> | Member,
      initialMode: PaymentMode = 'Cash'
    ): Promise<Member> => {
      const payload: CreateMemberDTO = {
        name: input.name,
        phone: input.phone,
        email: input.email,
        address: input.address,
        dateOfBirth: input.dateOfBirth,
        planId: input.planId,
        plan: input.plan,
        totalFee: input.totalFee,
        amountPaid: input.amountPaid,
        startDate: input.startDate,
        expiryDate: input.expiryDate,
        initialPaymentMode: initialMode,
      };

      const { member, initialPayment } =
        await memberService.createMember(payload);

      setMembers((prev) => [member, ...prev]);
      if (initialPayment) {
        setPayments((prev) => [initialPayment, ...prev]);
      }
      return member;
    },
    []
  );

  const updateMember = useCallback(async (updated: Member): Promise<Member> => {
    const payload: UpdateMemberDTO = {
      name: updated.name,
      phone: updated.phone,
      email: updated.email,
      address: updated.address,
      dateOfBirth: updated.dateOfBirth,
      planId: updated.planId,
      plan: updated.plan,
      totalFee: updated.totalFee,
      amountPaid: updated.amountPaid,
      startDate: updated.startDate,
      expiryDate: updated.expiryDate,
      dietPlan: updated.dietPlan,
    };

    const saved = await memberService.updateMember(updated.id, payload);
    setMembers((prev) => prev.map((m) => (m.id === saved.id ? saved : m)));
    return saved;
  }, []);

  const deleteMember = useCallback(async (id: string) => {
    await memberService.deleteMember(id);
    setMembers((prev) => prev.filter((m) => m.id !== id));
    setPayments((prev) => prev.filter((p) => p.memberId !== id));
  }, []);

  const renewMember = useCallback(
    async (id: string, payload: RenewMemberDTO): Promise<Member> => {
      const { member, payment } = await memberService.renewMember(id, payload);
      setMembers((prev) => prev.map((m) => (m.id === member.id ? member : m)));
      if (payment) {
        setPayments((prev) => [payment, ...prev]);
      }
      return member;
    },
    []
  );

  const updateDietPlan = useCallback(
    async (id: string, dietPlan: DietPlan): Promise<Member> => {
      const saved = await memberService.updateDietPlan(id, dietPlan);
      setMembers((prev) => prev.map((m) => (m.id === saved.id ? saved : m)));
      return saved;
    },
    []
  );

  const getMemberById = useCallback(
    (id: string) => members.find((m) => m.id === id),
    [members]
  );

  const recordPayment = useCallback(async (input: RecordPaymentDTO) => {
    const { payment, member } = await memberService.recordPayment(input);
    setMembers((prev) => prev.map((m) => (m.id === member.id ? member : m)));
    setPayments((prev) => [payment, ...prev]);
  }, []);

  const getPaymentsForMember = useCallback(
    (memberId: string) =>
      payments
        .filter((p) => p.memberId === memberId)
        .sort(
          (a, b) =>
            b.date.localeCompare(a.date) || b.id.localeCompare(a.id)
        ),
    [payments]
  );

  const resetMockData = useCallback(async () => {
    const data = await memberService.resetMockData();
    setMembers(data.members);
    setPayments(data.payments);
    setPlans(data.plans);
  }, []);

  return (
    <MemberContext.Provider
      value={{
        members,
        payments,
        plans,
        isLoading,
        refreshData,
        addMember,
        updateMember,
        deleteMember,
        renewMember,
        updateDietPlan,
        getMemberById,
        recordPayment,
        getPaymentsForMember,
        resetMockData,
      }}
    >
      {children}
    </MemberContext.Provider>
  );
}

export function useMembers(): MemberContextValue {
  const ctx = useContext(MemberContext);
  if (!ctx) {
    throw new Error('useMembers must be used within a MemberProvider');
  }
  return ctx;
}
