import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Member, PaymentRecord } from '../data/types';
import { colors, radius, spacing } from '../theme';
import {
  formatDisplayDate,
  getDaysRemaining,
  getMembershipStatus,
  MembershipStatus,
} from '../utils/date';
import { getMemberPaymentBreakdown, getPendingAmount } from '../utils/member';
import { Badge, BadgeVariant } from './Badge';
import { BrandIcon } from './BrandIcon';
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
        ? 'Expires today'
        : `${daysLeft}d left`;

  return (
    <Card padded={false} style={styles.card}>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.body, pressed && styles.pressed]}
      >
        {/* Top identity + status */}
        <View style={styles.topRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{getInitials(member.name)}</Text>
          </View>

          <View style={styles.nameBlock}>
            <Text style={styles.name} numberOfLines={1}>
              {member.name}
            </Text>
            <Text style={styles.subText} numberOfLines={1}>
              {member.phone} · {member.plan}
            </Text>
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

        {/* Financial & expiry metrics bar */}
        <View style={styles.metricsStrip}>
          <View style={styles.metricCol}>
            <Text style={styles.metricLabel}>Paid</Text>
            <Text style={styles.metricValue}>
              ₹{member.amountPaid.toLocaleString('en-IN')}
            </Text>
          </View>

          <View style={styles.metricDivider} />

          <View style={styles.metricCol}>
            <Text style={styles.metricLabel}>Due</Text>
            <Text
              style={[
                styles.metricValue,
                pending > 0 ? styles.dueValue : styles.clearValue,
              ]}
            >
              {pending > 0 ? `₹${pending.toLocaleString('en-IN')}` : '₹0'}
            </Text>
          </View>

          <View style={styles.metricDivider} />

          <View style={[styles.metricCol, styles.metricRight]}>
            <Text style={styles.metricLabel}>Expiry</Text>
            <Text style={styles.metricValue} numberOfLines={1}>
              {formatDisplayDate(member.expiryDate)}
            </Text>
            <Text style={styles.expiryHint} numberOfLines={1}>
              {expiryHint}
            </Text>
          </View>
        </View>

        {/* Mode marks & address */}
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
                  UPI ₹{upiPaid.toLocaleString('en-IN')}
                </Text>
              </View>
            ) : null}
            {cashPaid > 0 ? (
              <View style={[styles.modePill, styles.cashPill]}>
                <Ionicons name="cash-outline" size={12} color={colors.text} />
                <Text style={styles.cashPillText}>
                  Cash ₹{cashPaid.toLocaleString('en-IN')}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </Pressable>

      {/* Clean pill actions bar with real WhatsApp & Gmail logos */}
      {onWhatsApp || onEmail || onPress || (onPayDue && pending > 0) ? (
        <View style={styles.actionsFooter}>
          <View style={styles.actionsLeft}>
            {onPayDue && pending > 0 ? (
              <Pressable
                onPress={onPayDue}
                style={({ pressed }) => [
                  styles.actionPill,
                  styles.payPill,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons
                  name="wallet-outline"
                  size={14}
                  color={colors.warning}
                />
                <Text style={styles.payPillText}>Pay Due</Text>
              </Pressable>
            ) : null}

            {onWhatsApp ? (
              <Pressable
                onPress={onWhatsApp}
                style={({ pressed }) => [
                  styles.actionPill,
                  pressed && styles.pressed,
                ]}
              >
                <BrandIcon brand="whatsapp" size={16} />
                <Text style={styles.actionPillText}>WhatsApp</Text>
              </Pressable>
            ) : null}

            {onEmail ? (
              <Pressable
                onPress={onEmail}
                style={({ pressed }) => [
                  styles.actionPill,
                  pressed && styles.pressed,
                ]}
              >
                <BrandIcon brand="gmail" size={16} />
                <Text style={styles.actionPillText}>Gmail</Text>
              </Pressable>
            ) : null}
          </View>

          {onPress ? (
            <Pressable
              onPress={onPress}
              hitSlop={8}
              style={({ pressed }) => [
                styles.detailsTrigger,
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
    gap: spacing.md,
  },
  pressed: {
    opacity: 0.78,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.accentMuted,
    borderWidth: 1,
    borderColor: 'rgba(198, 244, 50, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: colors.accent,
    fontSize: 14,
    fontWeight: '800',
  },
  nameBlock: {
    flex: 1,
    gap: 2,
  },
  name: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  subText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '500',
  },
  badgeColumn: {
    alignItems: 'flex-end',
    gap: 4,
  },
  metricsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: radius.md,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  metricCol: {
    flex: 1,
  },
  metricRight: {
    flex: 1.35,
    alignItems: 'flex-end',
  },
  metricDivider: {
    width: 1,
    height: 26,
    backgroundColor: colors.border,
    marginHorizontal: spacing.sm,
  },
  metricLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 2,
  },
  metricValue: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  dueValue: {
    color: colors.warning,
  },
  clearValue: {
    color: colors.accent,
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
  actionsFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: 'rgba(18, 20, 23, 0.45)',
    gap: spacing.sm,
  },
  actionsLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
    flex: 1,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radius.full,
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  payPill: {
    backgroundColor: colors.warningMuted,
    borderColor: 'rgba(255, 176, 32, 0.4)',
  },
  payPillText: {
    color: colors.warning,
    fontSize: 12,
    fontWeight: '700',
  },
  actionPillText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  detailsTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingLeft: spacing.xs,
  },
  detailsText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
  },
});
