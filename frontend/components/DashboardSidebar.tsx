import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, radius, spacing } from '../theme';

export type SidebarKey =
  | 'dashboard'
  | 'customers'
  | 'payments'
  | 'diet-plans'
  | 'reminders'
  | 'settings';

export interface DashboardSidebarProps {
  activeKey: SidebarKey;
  reminderCount: number;
  onSelect: (key: SidebarKey) => void;
  onPressProfile: () => void;
}

const NAV_ITEMS: {
  key: SidebarKey;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: 'dashboard', label: 'Dashboard', icon: 'home' },
  { key: 'customers', label: 'Customers', icon: 'people-outline' },
  { key: 'payments', label: 'Payments', icon: 'card-outline' },
  { key: 'diet-plans', label: 'Diet Plans', icon: 'restaurant-outline' },
  { key: 'reminders', label: 'Reminders', icon: 'bar-chart-outline' },
  { key: 'settings', label: 'Settings', icon: 'settings-outline' },
];

/** Desktop/tablet left sidebar matching the Lean & Fit Gym console layout. */
export function DashboardSidebar({
  activeKey,
  reminderCount,
  onSelect,
  onPressProfile,
}: DashboardSidebarProps) {
  return (
    <View style={styles.sidebar}>
      {/* Brand header */}
      <View style={styles.brandBlock}>
        <Image
          source={require('../assets/gym-logo.jpg')}
          style={styles.logo}
          resizeMode="cover"
        />
        <Text style={styles.brandTitle}>Lean &amp; Fit Gym</Text>
        <Text style={styles.brandSub}>Owner Console</Text>
      </View>

      {/* Navigation list */}
      <ScrollView
        style={styles.navScroll}
        contentContainerStyle={styles.navList}
        showsVerticalScrollIndicator={false}
      >
        {NAV_ITEMS.map((item) => {
          const active = activeKey === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => onSelect(item.key)}
              style={({ pressed }) => [
                styles.navItem,
                active && styles.navItemActive,
                pressed && !active && styles.pressed,
              ]}
            >
              <Ionicons
                name={item.icon}
                size={18}
                color={active ? colors.accentText : colors.muted}
              />
              <Text
                style={[styles.navText, active && styles.navTextActive]}
                numberOfLines={1}
              >
                {item.label}
              </Text>
              {item.key === 'reminders' && reminderCount > 0 ? (
                <View style={styles.navBadge}>
                  <Text style={styles.navBadgeText}>{reminderCount}</Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}

        {/* Train Hard Stay Fit Promo Card (exact cropped reference artwork) */}
        <View style={styles.promoCard}>
          <Image
            source={require('../assets/sidebar-fitness.jpg')}
            style={styles.promoImg}
            resizeMode="cover"
          />
        </View>
      </ScrollView>

      {/* Bottom Owner Card (no personal name) */}
      <Pressable
        onPress={onPressProfile}
        style={({ pressed }) => [styles.ownerTile, pressed && styles.pressed]}
      >
        <View style={styles.ownerAvatar}>
          <Text style={styles.ownerAvatarText}>G</Text>
        </View>
        <View style={styles.ownerTextCol}>
          <Text style={styles.ownerName} numberOfLines={1}>
            Gym Owner
          </Text>
          <Text style={styles.ownerRole} numberOfLines={1}>
            Owner Console
          </Text>
        </View>
        <Ionicons name="chevron-down" size={16} color={colors.muted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  sidebar: {
    width: 224,
    backgroundColor: '#13161B',
    borderRightWidth: 1,
    borderRightColor: colors.border,
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    justifyContent: 'space-between',
  },
  brandBlock: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
    marginBottom: spacing.lg,
  },
  logo: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    marginBottom: spacing.sm,
  },
  brandTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  brandSub: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  navScroll: {
    flex: 1,
  },
  navList: {
    gap: spacing.xs + 2,
    paddingBottom: spacing.md,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md - 2,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  navItemActive: {
    backgroundColor: colors.accent,
  },
  navText: {
    flex: 1,
    color: colors.muted,
    fontSize: 14,
    fontWeight: '600',
  },
  navTextActive: {
    color: colors.accentText,
    fontWeight: '700',
  },
  navBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  navBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  promoCard: {
    height: 152,
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: spacing.lg,
  },
  promoImg: {
    width: '100%',
    height: '100%',
  },
  ownerTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    padding: spacing.sm + 2,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: spacing.sm,
  },
  ownerAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ownerAvatarText: {
    color: colors.accentText,
    fontSize: 14,
    fontWeight: '800',
  },
  ownerTextCol: {
    flex: 1,
  },
  ownerName: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  ownerRole: {
    color: colors.muted,
    fontSize: 11,
  },
  pressed: {
    opacity: 0.8,
  },
});
