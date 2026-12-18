import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import React, { useMemo } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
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
import {
  buildReminderMessage,
  sendEmailMessage,
  sendWhatsAppMessage,
} from '../../utils/messaging';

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

  const handleWhatsApp = (member: Member) => {
    return sendWhatsAppMessage(
      member.phone,
      member.name,
      buildReminderMessage(member)
    );
  };

  const handleEmail = (member: Member) => {
    const subject = `Membership Reminder - IRONPULSE Gym (${member.name})`;
    const body = buildReminderMessage(member);
    return sendEmailMessage(member.email, member.name, subject, body);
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
