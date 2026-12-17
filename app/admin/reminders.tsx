import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import React, { useMemo } from 'react';
import {
  Alert,
  FlatList,
  Linking,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Button, Card, EmptyState } from '../../components';
import { useMembers } from '../../context/MemberContext';
import { Member } from '../../data/types';
import { colors, spacing, typography } from '../../theme';
import {
  formatDisplayDate,
  getDaysRemaining,
  getMembershipStatus,
} from '../../utils/date';
import { getPendingAmount } from '../../utils/member';
import { normalizeDigits } from '../../utils/validation';

function buildReminderMessage(member: Member): string {
  const due = getPendingAmount(member);
  const expiryLabel = formatDisplayDate(member.expiryDate);
  const dueText =
    due > 0
      ? `Pending due amount: ₹${due.toLocaleString('en-IN')}.`
      : 'Due amount: ₹0 (Paid).';

  return `Hi ${member.name}, this is a reminder from IRONPULSE Gym regarding your ${member.plan} membership (Expiry date: ${expiryLabel}). ${dueText} Please reach out to renew or clear any pending balance.`;
}

async function openExternalUrl(url: string, failureTitle: string, failureMessage: string) {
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

export default function RemindersScreen() {
  const { members } = useMembers();

  const reminderMembers = useMemo(() => {
    return members
      .filter((member) => {
        const status = getMembershipStatus(member.expiryDate);
        const due = getPendingAmount(member);
        return status === 'expired' || status === 'expiring' || due > 0;
      })
      .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  }, [members]);

  const handleWhatsApp = async (member: Member) => {
    const digits = normalizeDigits(member.phone).slice(-10);
    if (digits.length !== 10) {
      Alert.alert(
        'Invalid Phone Number',
        `Cannot open WhatsApp for ${member.name} because the phone number is invalid.`
      );
      return;
    }

    const message = buildReminderMessage(member);
    const url = `https://wa.me/91${digits}?text=${encodeURIComponent(message)}`;
    await openExternalUrl(
      url,
      'Unable to Open WhatsApp',
      'WhatsApp or a supported browser is not available on this device.'
    );
  };

  const handleEmail = async (member: Member) => {
    if (!member.email.trim()) {
      Alert.alert(
        'Missing Email',
        `No email address is saved for ${member.name}.`
      );
      return;
    }

    const subject = `Membership Reminder - IRONPULSE Gym (${member.name})`;
    const body = buildReminderMessage(member);
    const url = `mailto:${member.email.trim()}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    await openExternalUrl(
      url,
      'Unable to Open Email',
      'No email app is configured on this device to compose mail.'
    );
  };

  const renderItem = ({ item }: { item: Member }) => {
    const status = getMembershipStatus(item.expiryDate);
    const daysLeft = getDaysRemaining(item.expiryDate);
    const due = getPendingAmount(item);

    const statusBadge =
      status === 'expired'
        ? { label: `Expired ${Math.abs(daysLeft)}d ago`, variant: 'danger' as const }
        : status === 'expiring'
          ? {
              label: daysLeft === 0 ? 'Expires today' : `Expiring in ${daysLeft}d`,
              variant: 'warning' as const,
            }
          : { label: 'Active', variant: 'accent' as const };

    return (
      <Card style={styles.card}>
        <View style={styles.headerRow}>
          <View style={styles.identity}>
            <Text style={styles.name} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={styles.contact} numberOfLines={1}>
              {item.phone} • {item.email}
            </Text>
          </View>
          <Badge label={statusBadge.label} variant={statusBadge.variant} showDot />
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>
            Expiry: {formatDisplayDate(item.expiryDate)}
          </Text>
          {due > 0 ? (
            <Badge
              label={`Due ₹${due.toLocaleString('en-IN')}`}
              variant="warning"
            />
          ) : (
            <Badge label="No Due" variant="muted" />
          )}
        </View>

        <View style={styles.actionsRow}>
          <Button
            title="WhatsApp"
            size="sm"
            variant="primary"
            leftIcon={
              <Ionicons
                name="logo-whatsapp"
                size={16}
                color={colors.accentText}
              />
            }
            onPress={() => handleWhatsApp(item)}
            style={styles.actionBtn}
          />

          <Button
            title="Email"
            size="sm"
            variant="secondary"
            leftIcon={
              <Ionicons name="mail-outline" size={16} color={colors.text} />
            }
            onPress={() => handleEmail(item)}
            style={styles.actionBtn}
          />
        </View>
      </Card>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <Stack.Screen options={{ title: 'Reminders' }} />
      <View style={styles.container}>
        <Text style={styles.summaryText}>
          {reminderMembers.length} member
          {reminderMembers.length === 1 ? '' : 's'} needing renewal or fee
          follow-up
        </Text>

        <FlatList
          data={reminderMembers}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.listContent,
            reminderMembers.length === 0 && styles.emptyContainer,
          ]}
          ListEmptyComponent={
            <EmptyState
              icon={
                <Ionicons
                  name="checkmark-circle-outline"
                  size={28}
                  color={colors.accent}
                />
              }
              title="All Caught Up"
              description="No members are expiring, expired, or have a pending due balance."
            />
          }
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  summaryText: {
    ...typography.caption,
    marginBottom: spacing.md,
  },
  listContent: {
    paddingBottom: spacing.xxl,
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  card: {
    marginBottom: spacing.md,
    gap: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  identity: {
    flex: 1,
  },
  name: {
    ...typography.subheading,
  },
  contact: {
    ...typography.small,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  metaLabel: {
    ...typography.caption,
    color: colors.text,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  actionBtn: {
    flex: 1,
  },
});
