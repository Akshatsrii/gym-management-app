import React from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { colors, radius, spacing } from '../theme';

export type CardVariant = 'default' | 'elevated' | 'outlined';

export interface CardProps {
  children: React.ReactNode;
  variant?: CardVariant;
  padded?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function Card({
  children,
  variant = 'default',
  padded = true,
  onPress,
  style,
}: CardProps) {
  const variantStyle: ViewStyle =
    variant === 'elevated'
      ? { backgroundColor: colors.cardElevated, borderColor: colors.border }
      : variant === 'outlined'
        ? { backgroundColor: 'transparent', borderColor: colors.border }
        : { backgroundColor: colors.card, borderColor: colors.border };

  const containerStyles = [
    styles.base,
    variantStyle,
    padded && styles.padded,
    style,
  ];

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          ...containerStyles,
          pressed && styles.pressed,
        ]}
      >
        {children}
      </Pressable>
    );
  }

  return <View style={containerStyles}>{children}</View>;
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  padded: {
    padding: spacing.lg,
  },
  pressed: {
    opacity: 0.88,
  },
});
