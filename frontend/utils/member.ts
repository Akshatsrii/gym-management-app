import { PLAN_DEFAULT_FEE, getDefaultPlanFee } from '../data/plans';
import { Member } from '../data/types';

export type PaymentStatus = 'paid' | 'partial' | 'unpaid';

export { PLAN_DEFAULT_FEE, getDefaultPlanFee };

/** Returns remaining fee balance (clamped to >= 0). */
export function getPendingAmount(
  member: Pick<Member, 'totalFee' | 'amountPaid'>
): number {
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
