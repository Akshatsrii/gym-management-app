import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Button, Card, EmptyState } from '../../components';
import { useMembers } from '../../context/MemberContext';
import { Member } from '../../data/types';
import { colors, radius, spacing, typography } from '../../theme';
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

type ReminderFilter = 'all' | 'expired' | 'expiring' | 'due';

const FILTERS: { key: ReminderFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'expiring', label: 'Expiring' },
  { key: 'expired', label: 'Expired' },
  { key: 'due', label: 'Fee Due' },
];

export default function RemindersScreen() {
  const { members } = useMembers();
  const [filter, setFilter] = useState<ReminderFilter>('all');

  const reminderMembers = useMemo(() => {
    return members
      .filter((member) => {
        const status = getMembershipStatus(member.expiryDate);
        const due = getPendingAmount(member);

        if (filter === 'expired') return status === 'expired';
        if (filter === 'expiring') return status === 'expiring';
        if (filter === 'due') return due > 0;
        return status === 'expired' || status === 'expiring' || due > 0;
      })
      .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  }, [members, filter]);

  const handleWhatsApp = (member: Member) =>
    sendWhatsAppMessage(
      member.phone,
      member.name,
      buildReminderMessage(member)
    );

  const handleEmail = (member: Member) =>
    sendEmailMessage(
      member.email,
      member.name,
      `Membership Reminder - Lean & Fit Gym (${member.name})`,
      buildReminderMessage(member)
    );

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

        <View style={styles.chipsWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {FILTERS.map((opt) => {
              const active = filter === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => setFilter(opt.key)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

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
              description={
                filter === 'all'
                  ? 'No members are expiring, expired, or have a pending due balance.'
                  : 'No members match this reminder filter.'
              }
              actionLabel={filter !== 'all' ? 'Show All' : undefined}
              onAction={filter !== 'all' ? () => setFilter('all') : undefined}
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
    marginBottom: spacing.sm,
  },
  chipsWrap: {
    marginBottom: spacing.md,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  chip: {
    paddingVertical: spacing.xs + 3,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.full,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  chipText: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '700',
  },
  chipTextActive: {
    color: colors.accentText,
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
