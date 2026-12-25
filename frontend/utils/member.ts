import { PLAN_DEFAULT_FEE, getDefaultPlanFee } from '../data/plans';
import { Member, PaymentMode, PaymentRecord } from '../data/types';

export type PaymentStatus = 'paid' | 'partial' | 'unpaid';

export interface MemberPaymentBreakdown {
  upiPaid: number;
  cashPaid: number;
  latestMode: PaymentMode | null;
}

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

/** Calculates how much a particular member has paid via UPI (Online) vs Cash. */
export function getMemberPaymentBreakdown(
  memberId: string,
  payments: Pick<PaymentRecord, 'memberId' | 'amount' | 'mode'>[]
): MemberPaymentBreakdown {
  let upiPaid = 0;
  let cashPaid = 0;
  let latestMode: PaymentMode | null = null;

  for (const payment of payments) {
    if (payment.memberId !== memberId) continue;
    if (!latestMode) latestMode = payment.mode;
    if (payment.mode === 'UPI') {
      upiPaid += payment.amount;
    } else {
      cashPaid += payment.amount;
    }
  }

  return { upiPaid, cashPaid, latestMode };
}
