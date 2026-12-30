import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DietPlan,
  Member,
  MembershipPlan,
  PaymentMode,
  PaymentRecord,
  PlanOption,
} from '../../data/types';
import {
  addDays,
  addMonths,
  computeExpiryDate,
  parseISODate,
  toISODate,
} from '../../utils/date';
import {
  BackendPaymentDTO,
  BackendPlanDTO,
  BackendUserDTO,
} from './types';

export const EMPTY_DIET: DietPlan = {
  breakfast: '',
  lunch: '',
  snack: '',
  dinner: '',
  notes: '',
};

export function normalizePlanName(name?: string): MembershipPlan {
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

export function toPlanOption(dto: BackendPlanDTO): PlanOption {
  return {
    id: String(dto._id),
    name: normalizePlanName(dto.name),
    duration: Number(dto.duration),
    durationType: dto.durationType,
    price: Number(dto.price),
    isActive: dto.isActive,
  };
}

export function computeBackendExpiry(
  startDate: string,
  plan?: PlanOption
): string {
  if (!plan) return computeExpiryDate(startDate, '1 Month');
  const start = parseISODate(startDate);
  if (plan.durationType === 'day') {
    return toISODate(addDays(start, plan.duration));
  }
  if (plan.durationType === 'year') {
    return toISODate(addMonths(start, plan.duration * 12));
  }
  return toISODate(addMonths(start, plan.duration));
}

export function toPaymentRecord(dto: BackendPaymentDTO): PaymentRecord {
  const dateStr = dto.paymentDate || dto.createdAt || toISODate(new Date());
  const mode: PaymentMode =
    String(dto.paymentMethod).toUpperCase() === 'UPI' ? 'UPI' : 'Cash';

  return {
    id: String(dto._id),
    memberId: dto.user ? String(dto.user) : '',
    planId: dto.plan ? String(dto.plan) : undefined,
    amount: Number(dto.amountPaid),
    remainingAmount: Number(dto.remainingAmount ?? 0),
    date: toISODate(parseISODate(dateStr)),
    mode,
    createdAt: dto.createdAt,
  };
}

/**
 * Computes amount paid toward the member's current membership cycle so past
 * renewals do not inflate the current cycle's `amountPaid`.
 */
export function computeCurrentCyclePaid(
  userPayments: PaymentRecord[],
  matchedPlanId: string | undefined,
  startDate: string
): number {
  const scoped = userPayments.filter((p) =>
    matchedPlanId && p.planId ? p.planId === matchedPlanId : true
  );
  if (scoped.length === 0) return 0;

  // If no payment exists on/after the current cycle's start date, due is full
  if (scoped[0].date < startDate) {
    return 0;
  }

  let cyclePaid = 0;
  for (let i = 0; i < scoped.length; i += 1) {
    const p = scoped[i];
    if (i > 0 && p.remainingAmount === 0) break;
    cyclePaid += p.amount;
  }
  return cyclePaid;
}

export async function readOverlayMap<T>(
  key: string
): Promise<Record<string, T>> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Record<string, T>) : {};
  } catch {
    return {};
  }
}

export async function writeOverlayEntry<T>(
  key: string,
  id: string,
  value: T
): Promise<void> {
  const map = await readOverlayMap<T>(key);
  map[id] = value;
  await AsyncStorage.setItem(key, JSON.stringify(map));
}

export async function removeOverlayEntry(
  key: string,
  id: string
): Promise<void> {
  const map = await readOverlayMap<unknown>(key);
  if (id in map) {
    delete map[id];
    await AsyncStorage.setItem(key, JSON.stringify(map));
  }
}

export function mapUserToMember(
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
  const planName = matchedPlan?.name ?? '1 Month';
  const totalFee = matchedPlan?.price ?? 0;

  const userPayments = payments.filter((p) => p.memberId === String(user._id));
  const userPaid = computeCurrentCyclePaid(
    userPayments,
    matchedPlan?.id,
    startDate
  );

  const backendDiet = user.dietPlan;
  const hasBackendDiet = Boolean(
    backendDiet &&
      (backendDiet.breakfast?.trim() ||
        backendDiet.lunch?.trim() ||
        backendDiet.snack?.trim() ||
        backendDiet.dinner?.trim() ||
        backendDiet.notes?.trim())
  );
  const resolvedDiet = hasBackendDiet
    ? {
        breakfast: backendDiet?.breakfast ?? '',
        lunch: backendDiet?.lunch ?? '',
        snack: backendDiet?.snack ?? '',
        dinner: backendDiet?.dinner ?? '',
        notes: backendDiet?.notes ?? '',
      }
    : (dietMap[String(user._id)] ?? { ...EMPTY_DIET });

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
    dietPlan: resolvedDiet,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
