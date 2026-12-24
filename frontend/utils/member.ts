import { Member, MembershipPlan } from '../data/types';

export type PaymentStatus = 'paid' | 'partial' | 'unpaid';

export const PLAN_DURATION_DAYS: Record<MembershipPlan, number> = {
  Monthly: 30,
  Quarterly: 90,
  Yearly: 365,
};

export const PLAN_DEFAULT_FEE: Record<MembershipPlan, number> = {
  Monthly: 1500,
  Quarterly: 4000,
  Yearly: 14000,
};

/** Returns remaining fee balance (clamped to >= 0). */
export function getPendingAmount(member: Pick<Member, 'totalFee' | 'amountPaid'>): number {
  return Math.max(0, member.totalFee - member.amountPaid);
}

/** Returns payment status derived from totalFee and amountPaid. */
export function getPaymentStatus(
  member: Pick<Member, 'totalFee' | 'amountPaid'>
): PaymentStatus {
  if (member.amountPaid >= member.totalFee) return 'paid';
  if (member.amountPaid > 0) return 'partial';
  return 'unpaid';
}
