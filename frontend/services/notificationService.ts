import { Alert, Linking } from 'react-native';
import { DietPlan, Member } from '../data/types';
import {
  buildCompleteSummaryMessage,
  buildDietPlanMessage,
  buildReminderMessage,
  buildSubscriptionDetailsMessage,
  sendEmailMessage,
  sendWhatsAppMessage,
} from '../utils/messaging';
import { apiRequest } from './apiClient';
import { ENV } from './config';
import { ENDPOINTS } from './endpoints';

export type NotificationType =
  | 'payment_reminder'
  | 'diet_plan'
  | 'plan_summary'
  | 'complete_summary';

export type NotificationChannel = 'whatsapp' | 'gmail';

export interface NotificationDeliveryResult {
  channel: NotificationChannel;
  status: 'sent' | 'deeplink' | 'failed';
  mode: 'smtp' | 'whatsapp_cloud_api' | 'deeplink' | 'skipped';
  recipient: string;
  deeplinkUrl?: string;
  error?: string;
}

export interface NotificationSendResponse {
  success: boolean;
  data: {
    user: { _id: string; name: string; email: string; phone: string };
    type: NotificationType;
    snapshot: {
      due: number;
      amountPaid: number;
      totalFee: number;
      planName: string;
      hasDiet: boolean;
    };
    subject: string;
    message: string;
    results: NotificationDeliveryResult[];
    deeplinks: Partial<Record<NotificationChannel, string>>;
  };
}

export interface BulkReminderResponse {
  success: boolean;
  message: string;
  data: {
    totalTargeted: number;
    sentCount: number;
    deeplinkCount: number;
    failedCount: number;
    items: {
      userId: string;
      name: string;
      due?: number;
      error?: string;
      results?: NotificationDeliveryResult[];
      deeplinks?: Partial<Record<NotificationChannel, string>>;
    }[];
  };
}

export interface AutomationStatusResponse {
  success: boolean;
  data: {
    gmailConfigured: boolean;
    whatsappApiConfigured: boolean;
    recentLogs: {
      _id: string;
      userId: string;
      channel: NotificationChannel;
      type: NotificationType;
      status: string;
      deliveryMode: string;
      recipient: string;
      subject: string;
      createdAt: string;
    }[];
  };
}

async function openUrlOrAlert(
  url: string,
  failureTitle: string,
  failureMessage: string
): Promise<boolean> {
  try {
    const supported = await Linking.canOpenURL(url);
    if (!supported) {
      Alert.alert(failureTitle, failureMessage);
      return false;
    }
    await Linking.openURL(url);
    return true;
  } catch {
    Alert.alert(failureTitle, failureMessage);
    return false;
  }
}

function buildLocalFallbackMessage(
  member: Member,
  type: NotificationType,
  dietOverride?: DietPlan
): { subject: string; body: string } {
  const effectiveDiet = dietOverride ?? member.dietPlan;
  if (type === 'diet_plan') {
    return {
      subject: `Your Diet Plan - Lean & Fit Gym (${member.name})`,
      body: buildDietPlanMessage(member.name, member.plan, effectiveDiet),
    };
  }
  if (type === 'plan_summary') {
    return {
      subject: `Subscription Details - Lean & Fit Gym (${member.name})`,
      body: buildSubscriptionDetailsMessage(member),
    };
  }
  if (type === 'complete_summary') {
    const updatedMember: Member = dietOverride
      ? { ...member, dietPlan: dietOverride }
      : member;
    return {
      subject: `Complete Gym Plan & Diet - Lean & Fit Gym (${member.name})`,
      body: buildCompleteSummaryMessage(updatedMember),
    };
  }
  return {
    subject: `Fee & Membership Reminder - Lean & Fit Gym (${member.name})`,
    body: buildReminderMessage(member),
  };
}

export async function getNotificationStatus(): Promise<
  AutomationStatusResponse['data'] | null
> {
  if (ENV.USE_MOCK_API) {
    return {
      gmailConfigured: false,
      whatsappApiConfigured: false,
      recentLogs: [],
    };
  }
  try {
    const res = await apiRequest<AutomationStatusResponse>(
      ENDPOINTS.NOTIFICATIONS.STATUS
    );
    return res.data;
  } catch {
    return null;
  }
}

export async function sendAutomatedNotification({
  member,
  type,
  channel,
  dietOverride,
  customMessage,
}: {
  member: Member;
  type: NotificationType;
  channel: NotificationChannel;
  dietOverride?: DietPlan;
  customMessage?: string;
}): Promise<void> {
  if (!ENV.USE_MOCK_API) {
    try {
      const effectiveMessage =
        customMessage ||
        (dietOverride
          ? buildLocalFallbackMessage(member, type, dietOverride).body
          : undefined);

      const response = await apiRequest<NotificationSendResponse>(
        ENDPOINTS.NOTIFICATIONS.SEND(member.id),
        {
          method: 'POST',
          body: {
            type,
            channels: [channel],
            customMessage: effectiveMessage,
          },
        }
      );

      const outcome = response.data.results.find(
        (item) => item.channel === channel
      );

      if (outcome?.status === 'sent') {
        const providerLabel =
          channel === 'gmail' ? 'Gmail Automation' : 'WhatsApp Cloud API';
        Alert.alert(
          'Sent Automatically',
          `${providerLabel} delivered this message to ${outcome.recipient}.`
        );
        return;
      }

      if (outcome?.status === 'deeplink' && outcome.deeplinkUrl) {
        const isWhatsapp = channel === 'whatsapp';
        await openUrlOrAlert(
          outcome.deeplinkUrl,
          isWhatsapp ? 'Unable to Open WhatsApp' : 'Unable to Open Gmail',
          isWhatsapp
            ? 'WhatsApp or a supported browser is not available on this device.'
            : 'No email app is configured on this device to compose mail.'
        );
        return;
      }

      if (outcome?.status === 'failed' && outcome.error) {
        Alert.alert('Cannot Send Notification', outcome.error);
        return;
      }
    } catch (error) {
      // If diet isn't saved on backend yet or network error occurred cleanly,
      // surface server validation error or fall back to local deeplink builder.
      const msg = error instanceof Error ? error.message : '';
      if (msg && msg.toLowerCase().includes('no diet plan')) {
        Alert.alert('Diet Plan Required', msg);
        return;
      }
    }
  }

  const fallback = buildLocalFallbackMessage(member, type, dietOverride);
  if (channel === 'whatsapp') {
    await sendWhatsAppMessage(
      member.phone,
      member.name,
      customMessage || fallback.body
    );
    return;
  }
  await sendEmailMessage(
    member.email,
    member.name,
    fallback.subject,
    customMessage || fallback.body
  );
}

export async function sendBulkAutomatedReminders({
  filter = 'due_or_expiring',
  channel = 'gmail',
}: {
  filter?: 'all' | 'due' | 'expired' | 'expiring' | 'due_or_expiring';
  channel?: NotificationChannel;
}): Promise<BulkReminderResponse['data'] | null> {
  if (ENV.USE_MOCK_API) {
    Alert.alert(
      'Demo Mode',
      'Bulk background sending requires the backend API connection. Tap individual WhatsApp or Gmail buttons below.'
    );
    return null;
  }

  const res = await apiRequest<BulkReminderResponse>(
    ENDPOINTS.NOTIFICATIONS.SEND_BULK,
    {
      method: 'POST',
      body: {
        filter,
        channels: [channel],
        type: 'payment_reminder',
      },
    }
  );
  return res.data;
}

export async function autoNotifyIfConfigured(
  memberId: string,
  type: NotificationType
): Promise<void> {
  if (ENV.USE_MOCK_API) return;
  try {
    const status = await getNotificationStatus();
    if (!status) return;
    const channels: NotificationChannel[] = [];
    if (status.whatsappApiConfigured) channels.push('whatsapp');
    if (status.gmailConfigured) channels.push('gmail');
    if (channels.length === 0) return;

    await apiRequest(ENDPOINTS.NOTIFICATIONS.SEND(memberId), {
      method: 'POST',
      body: { type, channels },
    });
  } catch {
    // Non-blocking background notification hook
  }
}
