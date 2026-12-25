import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Member, PaymentRecord } from '../data/types';
import { colors, radius, spacing, typography } from '../theme';
import {
  formatDisplayDate,
  getDaysRemaining,
  getMembershipStatus,
  MembershipStatus,
} from '../utils/date';
import { getMemberPaymentBreakdown, getPendingAmount } from '../utils/member';
import { Badge, BadgeVariant } from './Badge';
import { Card } from './Card';

export interface MemberCardProps {
  member: Member;
  payments?: PaymentRecord[];
  onPress?: () => void;
  onWhatsApp?: () => void;
  onEmail?: () => void;
  onPayDue?: () => void;
}

const STATUS_BADGE: Record<
  MembershipStatus,
  { label: string; variant: BadgeVariant }
> = {
  active: { label: 'Active', variant: 'accent' },
  expiring: { label: 'Expiring', variant: 'warning' },
  expired: { label: 'Expired', variant: 'danger' },
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'M';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function MemberCard({
  member,
  payments = [],
  onPress,
  onWhatsApp,
  onEmail,
  onPayDue,
}: MemberCardProps) {
  const status = getMembershipStatus(member.expiryDate);
  const daysLeft = getDaysRemaining(member.expiryDate);
  const badgeConfig = STATUS_BADGE[status];
  const pending = getPendingAmount(member);
  const { upiPaid, cashPaid } = getMemberPaymentBreakdown(member.id, payments);

  const expiryHint =
    daysLeft < 0
      ? `${Math.abs(daysLeft)}d overdue`
      : daysLeft === 0
        ? 'Today'
        : `${daysLeft}d left`;

  return (
    <Card padded={false} style={styles.card}>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.body, pressed && styles.pressed]}
      >
        <View style={styles.topRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{getInitials(member.name)}</Text>
          </View>

          <View style={styles.nameBlock}>
            <Text style={styles.name} numberOfLines={1}>
              {member.name}
            </Text>
            <View style={styles.subRow}>
              <Ionicons
                name="call-outline"
                size={12}
                color={colors.muted}
                style={styles.subIcon}
              />
              <Text style={styles.subText} numberOfLines={1}>
                {member.phone}
              </Text>
            </View>
            {member.address.trim() ? (
              <View style={styles.subRow}>
                <Ionicons
                  name="location-outline"
                  size={12}
                  color={colors.muted}
                  style={styles.subIcon}
                />
                <Text style={styles.subText} numberOfLines={1}>
                  {member.address}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.badgeColumn}>
            <Badge
              label={badgeConfig.label}
              variant={badgeConfig.variant}
              showDot
            />
            {pending > 0 ? (
              <Badge
                label={`Pending ₹${pending.toLocaleString('en-IN')}`}
                variant="warning"
              />
            ) : (
              <Badge label="Paid ✓" variant="accent" />
            )}
          </View>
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
            <Text style={styles.metaLabel}>Paid / Due</Text>
            <Text style={styles.metaValue} numberOfLines={1}>
              ₹{member.amountPaid.toLocaleString('en-IN')}
            </Text>
            {pending > 0 ? (
              <Text style={styles.dueText} numberOfLines={1}>
                ₹{pending.toLocaleString('en-IN')} due
              </Text>
            ) : (
              <Text style={styles.paidTag} numberOfLines={1}>
                Fully paid
              </Text>
            )}
          </View>

          <View style={[styles.metaItem, styles.metaRight]}>
            <Text style={styles.metaLabel}>Expiry</Text>
            <Text style={styles.metaValue} numberOfLines={1}>
              {formatDisplayDate(member.expiryDate)}
            </Text>
            <Text style={styles.expiryHint} numberOfLines={1}>
              {expiryHint}
            </Text>
          </View>
        </View>

        {upiPaid > 0 || cashPaid > 0 ? (
          <View style={styles.modeSummaryRow}>
            {upiPaid > 0 ? (
              <View style={[styles.modePill, styles.upiPill]}>
                <Ionicons
                  name="qr-code-outline"
                  size={12}
                  color={colors.accent}
                />
                <Text style={styles.upiPillText}>
                  UPI: ₹{upiPaid.toLocaleString('en-IN')}
                </Text>
              </View>
            ) : null}
            {cashPaid > 0 ? (
              <View style={[styles.modePill, styles.cashPill]}>
                <Ionicons name="cash-outline" size={12} color={colors.text} />
                <Text style={styles.cashPillText}>
                  Cash: ₹{cashPaid.toLocaleString('en-IN')}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </Pressable>

      {onWhatsApp || onEmail || onPress || (onPayDue && pending > 0) ? (
        <View style={styles.quickActions}>
          {onPayDue && pending > 0 ? (
            <Pressable
              onPress={onPayDue}
              style={({ pressed }) => [
                styles.quickBtn,
                styles.payBtn,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                name="wallet-outline"
                size={15}
                color={colors.warning}
              />
              <Text style={styles.payText}>Pay Due</Text>
            </Pressable>
          ) : null}

          {onWhatsApp ? (
            <Pressable
              onPress={onWhatsApp}
              style={({ pressed }) => [
                styles.quickBtn,
                styles.whatsAppBtn,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                name="logo-whatsapp"
                size={15}
                color={colors.accent}
              />
              <Text style={styles.whatsAppText}>WhatsApp</Text>
            </Pressable>
          ) : null}

          {onEmail ? (
            <Pressable
              onPress={onEmail}
              style={({ pressed }) => [
                styles.quickBtn,
                styles.emailBtn,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="mail-outline" size={15} color={colors.text} />
              <Text style={styles.emailText}>Email</Text>
            </Pressable>
          ) : null}

          {onPress ? (
            <Pressable
              onPress={onPress}
              style={({ pressed }) => [
                styles.quickBtn,
                styles.detailsBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.detailsText}>Details</Text>
              <Ionicons
                name="chevron-forward"
                size={14}
                color={colors.muted}
              />
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: spacing.md,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  body: {
    padding: spacing.lg,
  },
  pressed: {
    opacity: 0.82,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.accentMuted,
    borderWidth: 1,
    borderColor: 'rgba(198, 244, 50, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: colors.accent,
    fontSize: 14,
    fontWeight: '700',
  },
  nameBlock: {
    flex: 1,
  },
  badgeColumn: {
    alignItems: 'flex-end',
    gap: 5,
  },
  name: {
    ...typography.subheading,
    fontSize: 16,
    marginBottom: 2,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  subIcon: {
    marginRight: 4,
  },
  subText: {
    ...typography.small,
    color: colors.muted,
    fontWeight: '500',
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
    flex: 0.9,
  },
  metaAmount: {
    flex: 1.2,
  },
  metaRight: {
    flex: 1.1,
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
    fontWeight: '700',
  },
  dueText: {
    color: colors.warning,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  paidTag: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  expiryHint: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
  modeSummaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
    marginTop: spacing.sm + 2,
  },
  modePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 3,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  upiPill: {
    backgroundColor: colors.accentMuted,
    borderColor: 'rgba(198, 244, 50, 0.35)',
  },
  upiPillText: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: '700',
  },
  cashPill: {
    backgroundColor: colors.background,
    borderColor: colors.border,
  },
  cashPillText: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '600',
  },
  quickActions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.cardElevated,
  },
  quickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm + 2,
    gap: 6,
  },
  payBtn: {
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  payText: {
    color: colors.warning,
    fontSize: 12,
    fontWeight: '700',
  },
  whatsAppBtn: {
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  emailBtn: {
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  detailsBtn: {
    flex: 0.85,
  },
  whatsAppText: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  emailText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  detailsText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
  },
});
