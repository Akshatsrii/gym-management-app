import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Member } from '../data/types';
import { colors, radius, spacing, typography } from '../theme';
import {
  formatDisplayDate,
  getMembershipStatus,
  MembershipStatus,
} from '../utils/date';
import { getPendingAmount } from '../utils/member';
import { Badge, BadgeVariant } from './Badge';
import { Card } from './Card';

export interface MemberCardProps {
  member: Member;
  onPress?: () => void;
}

const STATUS_BADGE: Record<
  MembershipStatus,
  { label: string; variant: BadgeVariant }
> = {
  active: { label: 'Active', variant: 'accent' },
  expiring: { label: 'Expiring', variant: 'warning' },
  expired: { label: 'Expired', variant: 'danger' },
};

export function MemberCard({ member, onPress }: MemberCardProps) {
  const status = getMembershipStatus(member.expiryDate);
  const badgeConfig = STATUS_BADGE[status];
  const pending = getPendingAmount(member);

  return (
    <Card onPress={onPress} style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.nameBlock}>
          <Text style={styles.name} numberOfLines={1}>
            {member.name}
          </Text>
          <View style={styles.addressRow}>
            <Ionicons
              name="location-outline"
              size={13}
              color={colors.muted}
              style={styles.addressIcon}
            />
            <Text style={styles.address} numberOfLines={1}>
              {member.address}
            </Text>
          </View>
        </View>
        <Badge
          label={badgeConfig.label}
          variant={badgeConfig.variant}
          showDot
        />
      </View>

      <View style={styles.divider} />

      <View style={styles.metaGrid}>
        <View style={styles.metaItem}>
          <Text style={styles.metaLabel}>Plan</Text>
          <Text style={styles.metaValue} numberOfLines={1}>
            {member.plan}
          </Text>
        </View>

        <View style={[styles.metaItem, styles.metaAmount]}>
          <Text style={styles.metaLabel}>Amount Paid</Text>
          <Text style={styles.metaValue} numberOfLines={1}>
            ₹{member.amountPaid.toLocaleString('en-IN')}
          </Text>
          {pending > 0 ? (
            <Text style={styles.dueText} numberOfLines={1}>
              ₹{pending.toLocaleString('en-IN')} due
            </Text>
          ) : null}
        </View>

        <View style={[styles.metaItem, styles.metaRight]}>
          <Text style={styles.metaLabel}>Expiry</Text>
          <Text style={styles.metaValue} numberOfLines={1}>
            {formatDisplayDate(member.expiryDate)}
          </Text>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: spacing.md,
    borderRadius: radius.lg,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  nameBlock: {
    flex: 1,
  },
  name: {
    ...typography.subheading,
    fontSize: 16,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  addressIcon: {
    marginRight: 4,
  },
  address: {
    ...typography.caption,
    flex: 1,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  metaGrid: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  metaItem: {
    flex: 1,
  },
  metaAmount: {
    flex: 1.2,
  },
  metaRight: {
    alignItems: 'flex-end',
  },
  metaLabel: {
    ...typography.small,
    color: colors.muted,
    marginBottom: 2,
  },
  metaValue: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  dueText: {
    color: colors.warning,
    fontSize: 11,
    fontWeight: '600',
  },
});
