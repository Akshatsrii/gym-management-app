import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { MOCK_MEMBERS } from '../data/mockMembers';
import { Member, PaymentMode, PaymentRecord } from '../data/types';

const STORAGE_KEY = '@gym_members_v1';
const PAYMENTS_STORAGE_KEY = '@gym_payments_v1';

export interface RecordPaymentInput {
  memberId: string;
  amount: number;
  date: string;
  mode: PaymentMode;
  note?: string;
}

interface MemberContextValue {
  members: Member[];
  payments: PaymentRecord[];
  isLoading: boolean;
  addMember: (member: Member, initialMode?: PaymentMode) => Promise<void>;
  updateMember: (member: Member) => Promise<void>;
  deleteMember: (id: string) => Promise<void>;
  getMemberById: (id: string) => Member | undefined;
  recordPayment: (input: RecordPaymentInput) => Promise<void>;
  getPaymentsForMember: (memberId: string) => PaymentRecord[];
  resetMockData: () => Promise<void>;
}

const MemberContext = createContext<MemberContextValue | undefined>(undefined);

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

export function MemberProvider({ children }: { children: React.ReactNode }) {
  const [members, setMembers] = useState<Member[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadData() {
      try {
        const [storedMembersRaw, storedPaymentsRaw] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEY),
          AsyncStorage.getItem(PAYMENTS_STORAGE_KEY),
        ]);

        if (!active) return;

        let loadedMembers = MOCK_MEMBERS;
        if (storedMembersRaw) {
          loadedMembers = JSON.parse(storedMembersRaw) as Member[];
        } else {
          await AsyncStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(MOCK_MEMBERS)
          );
        }

        let loadedPayments: PaymentRecord[];
        if (storedPaymentsRaw) {
          loadedPayments = JSON.parse(storedPaymentsRaw) as PaymentRecord[];
        } else {
          loadedPayments = createSeedPayments(loadedMembers);
          await AsyncStorage.setItem(
            PAYMENTS_STORAGE_KEY,
            JSON.stringify(loadedPayments)
          );
        }

        if (active) {
          setMembers(loadedMembers);
          setPayments(loadedPayments);
        }
      } catch (error) {
        console.warn('Failed to load members from AsyncStorage:', error);
        if (active) {
          setMembers(MOCK_MEMBERS);
          setPayments(createSeedPayments(MOCK_MEMBERS));
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadData();
    return () => {
      active = false;
    };
  }, []);

  const persistMembers = useCallback(async (next: Member[]) => {
    setMembers(next);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (error) {
      console.warn('Failed to save members to AsyncStorage:', error);
    }
  }, []);

  const persistPayments = useCallback(async (next: PaymentRecord[]) => {
    setPayments(next);
    try {
      await AsyncStorage.setItem(PAYMENTS_STORAGE_KEY, JSON.stringify(next));
    } catch (error) {
      console.warn('Failed to save payments to AsyncStorage:', error);
    }
  }, []);

  const addMember = useCallback(
    async (member: Member, initialMode: PaymentMode = 'Cash') => {
      const nextMembers = [member, ...members];
      await persistMembers(nextMembers);

      if (member.amountPaid > 0) {
        const initialRecord: PaymentRecord = {
          id: `pay-${Date.now()}`,
          memberId: member.id,
          amount: member.amountPaid,
          date: member.startDate,
          mode: initialMode,
          note: 'Initial membership payment',
        };
        await persistPayments([initialRecord, ...payments]);
      }
    },
    [members, payments, persistMembers, persistPayments]
  );

  const updateMember = useCallback(
    async (updated: Member) => {
      const next = members.map((m) => (m.id === updated.id ? updated : m));
      await persistMembers(next);
    },
    [members, persistMembers]
  );

  const deleteMember = useCallback(
    async (id: string) => {
      const nextMembers = members.filter((m) => m.id !== id);
      const nextPayments = payments.filter((p) => p.memberId !== id);
      await Promise.all([
        persistMembers(nextMembers),
        persistPayments(nextPayments),
      ]);
    },
    [members, payments, persistMembers, persistPayments]
  );

  const getMemberById = useCallback(
    (id: string) => members.find((m) => m.id === id),
    [members]
  );

  const recordPayment = useCallback(
    async ({ memberId, amount, date, mode, note }: RecordPaymentInput) => {
      const target = members.find((m) => m.id === memberId);
      if (!target) return;

      const nextPaid = Math.min(target.totalFee, target.amountPaid + amount);
      const nextMembers = members.map((m) =>
        m.id === memberId ? { ...m, amountPaid: nextPaid } : m
      );

      const newRecord: PaymentRecord = {
        id: `pay-${Date.now()}`,
        memberId,
        amount,
        date,
        mode,
        note,
      };
      const nextPayments = [newRecord, ...payments];

      await Promise.all([
        persistMembers(nextMembers),
        persistPayments(nextPayments),
      ]);
    },
    [members, payments, persistMembers, persistPayments]
  );

  const getPaymentsForMember = useCallback(
    (memberId: string) =>
      payments
        .filter((p) => p.memberId === memberId)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [payments]
  );

  const resetMockData = useCallback(async () => {
    const seedPayments = createSeedPayments(MOCK_MEMBERS);
    await Promise.all([
      persistMembers(MOCK_MEMBERS),
      persistPayments(seedPayments),
    ]);
  }, [persistMembers, persistPayments]);

  return (
    <MemberContext.Provider
      value={{
        members,
        payments,
        isLoading,
        addMember,
        updateMember,
        deleteMember,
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
