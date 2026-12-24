import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors, radius, spacing } from '../theme';

export type BadgeVariant = 'accent' | 'warning' | 'danger' | 'muted';

export interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  showDot?: boolean;
  style?: StyleProp<ViewStyle>;
}

const BADGE_PALETTE: Record<
  BadgeVariant,
  { bg: string; text: string; dot: string }
> = {
  accent: {
    bg: colors.accentMuted,
    text: colors.accent,
    dot: colors.accent,
  },
  warning: {
    bg: colors.warningMuted,
    text: colors.warning,
    dot: colors.warning,
  },
  danger: {
    bg: colors.dangerMuted,
    text: colors.danger,
    dot: colors.danger,
  },
  muted: {
    bg: colors.mutedSurface,
    text: colors.muted,
    dot: colors.muted,
  },
};

export function Badge({
  label,
  variant = 'accent',
  showDot = false,
  style,
}: BadgeProps) {
  const palette = BADGE_PALETTE[variant];

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }, style]}>
      {showDot ? (
        <View style={[styles.dot, { backgroundColor: palette.dot }]} />
      ) : null}
      <Text style={[styles.label, { color: palette.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radius.full,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: radius.full,
    marginRight: spacing.xs + 2,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
  },
});
