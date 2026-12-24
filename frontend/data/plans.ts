import { PlanOption } from '../data/types';

export const PLAN_CATALOG: Omit<PlanOption, 'id'>[] = [
  {
    name: '1 Month',
    duration: 1,
    durationType: 'month',
    price: 1000,
    isActive: true,
  },
  {
    name: '3 Months',
    duration: 3,
    durationType: 'month',
    price: 2500,
    isActive: true,
  },
  {
    name: '6 Months',
    duration: 6,
    durationType: 'month',
    price: 4500,
    isActive: true,
  },
  {
    name: '1 Year',
    duration: 12,
    durationType: 'month',
    price: 6000,
    isActive: true,
  },
  {
    name: 'Girls Offer',
    duration: 1,
    durationType: 'month',
    price: 800,
    isActive: true,
  },
  {
    name: 'Personal Training',
    duration: 1,
    durationType: 'month',
    price: 4000,
    isActive: true,
  },
];

export const PLAN_MONTHS: Record<string, number> = {
  '1 Month': 1,
  '3 Months': 3,
  '6 Months': 6,
  '1 Year': 12,
  'Girls Offer': 1,
  'Personal Training': 1,
  // Legacy aliases
  Monthly: 1,
  Quarterly: 3,
  Yearly: 12,
};

export const PLAN_DEFAULT_FEE: Record<string, number> = {
  '1 Month': 1000,
  '3 Months': 2500,
  '6 Months': 4500,
  '1 Year': 6000,
  'Girls Offer': 800,
  'Personal Training': 4000,
  // Legacy aliases
  Monthly: 1000,
  Quarterly: 2500,
  Yearly: 6000,
};

export function getPlanMonths(planName: string): number {
  return PLAN_MONTHS[planName] ?? 1;
}

export function getDefaultPlanFee(planName: string): number {
  return PLAN_DEFAULT_FEE[planName] ?? 1000;
}
