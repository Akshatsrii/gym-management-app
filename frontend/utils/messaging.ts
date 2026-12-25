import { Alert, Linking } from 'react-native';
import { DietPlan, Member } from '../data/types';
import {
  formatDisplayDate,
  getDaysRemaining,
  getMembershipStatus,
} from './date';
import { getPendingAmount } from './member';
import { normalizeDigits } from './validation';

async function openExternalUrl(
  url: string,
  failureTitle: string,
  failureMessage: string
) {
  try {
    const supported = await Linking.canOpenURL(url);
    if (!supported) {
      Alert.alert(failureTitle, failureMessage);
      return;
    }
    await Linking.openURL(url);
  } catch {
    Alert.alert(failureTitle, failureMessage);
  }
}

export async function sendWhatsAppMessage(
  phone: string,
  memberName: string,
  message: string
): Promise<void> {
  const digits = normalizeDigits(phone).slice(-10);
  if (digits.length !== 10) {
    Alert.alert(
      'Invalid Phone Number',
      `Cannot open WhatsApp for ${memberName} because the 10-digit phone number is invalid.`
    );
    return;
  }

  const url = `https://wa.me/91${digits}?text=${encodeURIComponent(message)}`;
  await openExternalUrl(
    url,
    'Unable to Open WhatsApp',
    'WhatsApp or a supported browser is not available on this device.'
  );
}

export async function sendEmailMessage(
  email: string,
  memberName: string,
  subject: string,
  body: string
): Promise<void> {
  const trimmed = email.trim();
  if (!trimmed) {
    Alert.alert(
      'Missing Email',
      `No email address is saved for ${memberName}.`
    );
    return;
  }

  const url = `mailto:${trimmed}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  await openExternalUrl(
    url,
    'Unable to Open Email',
    'No email app is configured on this device to compose mail.'
  );
}

export function hasDietContent(diet: DietPlan): boolean {
  return Boolean(
    diet.breakfast.trim() ||
      diet.lunch.trim() ||
      diet.snack.trim() ||
      diet.dinner.trim() ||
      diet.notes.trim()
  );
}

export function buildReminderMessage(member: Member): string {
  const due = getPendingAmount(member);
  const expiryLabel = formatDisplayDate(member.expiryDate);
  const dueText =
    due > 0
      ? `Pending due amount: ₹${due.toLocaleString('en-IN')}.`
      : 'Due amount: ₹0 (Paid).';

  return `Hi ${member.name}, this is a reminder from Lean & Fit Gym regarding your ${member.plan} membership (Expiry date: ${expiryLabel}). ${dueText} Please reach out to renew or clear any pending balance.`;
}

export function buildSubscriptionDetailsMessage(member: Member): string {
  const due = getPendingAmount(member);
  const daysLeft = getDaysRemaining(member.expiryDate);
  const status = getMembershipStatus(member.expiryDate);
  const statusLabel =
    status === 'expired'
      ? `Expired (${Math.abs(daysLeft)} days ago)`
      : status === 'expiring'
        ? daysLeft === 0
          ? 'Expiring Today'
          : `Expiring in ${daysLeft} days`
        : `Active (${daysLeft} days remaining)`;

  return [
    `Hi ${member.name}, here are your Lean & Fit Gym subscription details:`,
    ``,
    `• Plan: ${member.plan}`,
    `• Status: ${statusLabel}`,
    `• Start Date: ${formatDisplayDate(member.startDate)}`,
    `• Expiry Date: ${formatDisplayDate(member.expiryDate)}`,
    `• Total Fee: ₹${member.totalFee.toLocaleString('en-IN')}`,
    `• Amount Paid: ₹${member.amountPaid.toLocaleString('en-IN')}`,
    `• Pending Due: ₹${due.toLocaleString('en-IN')}`,
    ``,
    `Thank you for training with Lean & Fit Gym!`,
  ].join('\n');
}

export function buildDietPlanMessage(
  memberName: string,
  plan: string,
  diet: DietPlan
): string {
  const lines = [
    `Hi ${memberName}, here is your Lean & Fit Gym Diet Plan (${plan} Membership):`,
    ``,
    `• Breakfast: ${diet.breakfast.trim() || 'Not specified'}`,
    `• Lunch: ${diet.lunch.trim() || 'Not specified'}`,
    `• Snack: ${diet.snack.trim() || 'Not specified'}`,
    `• Dinner: ${diet.dinner.trim() || 'Not specified'}`,
  ];

  if (diet.notes.trim()) {
    lines.push(`• Coach Notes: ${diet.notes.trim()}`);
  }

  lines.push('', 'Stay consistent and hydrated!');
  return lines.join('\n');
}

export function buildCompleteSummaryMessage(member: Member): string {
  const subscriptionPart = buildSubscriptionDetailsMessage(member);
  if (!hasDietContent(member.dietPlan)) {
    return subscriptionPart;
  }

  const dietLines = [
    '',
    '--- Diet Plan ---',
    `• Breakfast: ${member.dietPlan.breakfast.trim() || 'Not specified'}`,
    `• Lunch: ${member.dietPlan.lunch.trim() || 'Not specified'}`,
    `• Snack: ${member.dietPlan.snack.trim() || 'Not specified'}`,
    `• Dinner: ${member.dietPlan.dinner.trim() || 'Not specified'}`,
  ];

  if (member.dietPlan.notes.trim()) {
    dietLines.push(`• Notes: ${member.dietPlan.notes.trim()}`);
  }

  return `${subscriptionPart}\n${dietLines.join('\n')}`;
}
