import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PaymentMode } from '../data/types';
import { colors, radius, spacing } from '../theme';

export interface PaymentModeSelectorProps {
  value: PaymentMode;
  onChange: (mode: PaymentMode) => void;
  label?: string;
  disabled?: boolean;
}

const MODE_OPTIONS: {
  mode: PaymentMode;
  title: string;
  subtitle: string;
  icon: 'qr-code-outline' | 'cash-outline';
}[] = [
  {
    mode: 'UPI',
    title: 'UPI (Online)',
    subtitle: 'GPay / PhonePe / QR',
    icon: 'qr-code-outline',
  },
  {
    mode: 'Cash',
    title: 'Cash',
    subtitle: 'Hand cash paid',
    icon: 'cash-outline',
  },
];

/** Two-button selector for marking a customer payment as UPI (Online) or Cash. */
export function PaymentModeSelector({
  value,
  onChange,
  label = 'Payment Method',
  disabled = false,
}: PaymentModeSelectorProps) {
  return (
    <View style={disabled ? styles.disabledWrap : undefined}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.row}>
        {MODE_OPTIONS.map((option) => {
          const active = value === option.mode;
          return (
            <Pressable
              key={option.mode}
              disabled={disabled}
              onPress={() => onChange(option.mode)}
              style={({ pressed }) => [
                styles.button,
                active && styles.buttonActive,
                pressed && !disabled && styles.pressed,
              ]}
            >
              <Ionicons
                name={option.icon}
                size={18}
                color={active ? colors.accentText : colors.accent}
              />
              <View style={styles.textCol}>
                <Text
                  style={[styles.title, active && styles.titleActive]}
                  numberOfLines={1}
                >
                  {option.title}
                </Text>
                <Text
                  style={[styles.subtitle, active && styles.subtitleActive]}
                  numberOfLines={1}
                >
                  {option.subtitle}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  disabledWrap: {
    opacity: 0.45,
  },
  label: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: spacing.xs + 2,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md - 2,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  buttonActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  pressed: {
    opacity: 0.85,
  },
  textCol: {
    flex: 1,
  },
  title: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  titleActive: {
    color: colors.accentText,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 1,
  },
  subtitleActive: {
    color: colors.accentText,
    opacity: 0.82,
  },
});
