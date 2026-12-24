import { getPlanMonths } from '../data/plans';
import { MembershipPlan } from '../data/types';

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export type MembershipStatus = 'active' | 'expiring' | 'expired';

export const PLAN_MONTHS: Record<string, number> = {
  '1 Month': 1,
  '3 Months': 3,
  '6 Months': 6,
  '1 Year': 12,
  'Girls Offer': 1,
  'Personal Training': 1,
  Monthly: 1,
  Quarterly: 3,
  Yearly: 12,
};

/** Formats a Date as YYYY-MM-DD in local calendar time. */
export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Parses a YYYY-MM-DD (or full ISO timestamp) string into a local-midnight Date. */
export function parseISODate(dateStr: string): Date {
  const datePart = dateStr.trim().slice(0, 10);
  const [year, month, day] = datePart.split('-').map(Number);
  if (!year || !month || !day) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  return new Date(year, month - 1, day);
}

/** Returns a new Date shifted by the given number of days. */
export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

/** Returns a new Date shifted by the given number of calendar months (clamped to month end). */
export function addMonths(date: Date, months: number): Date {
  const targetMonth = date.getMonth() + months;
  const targetYear = date.getFullYear() + Math.floor(targetMonth / 12);
  const normalizedMonth = ((targetMonth % 12) + 12) % 12;
  const maxDay = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  const day = Math.min(date.getDate(), maxDay);
  return new Date(targetYear, normalizedMonth, day);
}

/** Computes expiry YYYY-MM-DD from startDate (YYYY-MM-DD) + plan duration in months. */
export function computeExpiryDate(
  startDateISO: string,
  plan: MembershipPlan
): string {
  const start = parseISODate(startDateISO);
  return toISODate(addMonths(start, getPlanMonths(plan)));
}

/** Returns a YYYY-MM-DD string offset from today (or an optional reference date). */
export function relativeISODate(daysOffset: number, baseDate = new Date()): string {
  return toISODate(addDays(baseDate, daysOffset));
}

/** Computes whole days remaining until expiryDate (negative when expired). */
export function getDaysRemaining(expiryDate: string, now = new Date()): number {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const expiry = parseISODate(expiryDate);
  return Math.round((expiry.getTime() - today.getTime()) / MS_PER_DAY);
}

/** Classifies membership as active, expiring (within 7 days), or expired. */
export function getMembershipStatus(
  expiryDate: string,
  now = new Date()
): MembershipStatus {
  const daysLeft = getDaysRemaining(expiryDate, now);
  if (daysLeft < 0) return 'expired';
  if (daysLeft <= 7) return 'expiring';
  return 'active';
}

/** Formats a YYYY-MM-DD string for display (e.g., "17 Dec 2026"). */
export function formatDisplayDate(dateStr: string): string {
  const date = parseISODate(dateStr);
  return date.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
