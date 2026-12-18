import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState, Input, MemberCard } from '../../components';
import { useMembers } from '../../context/MemberContext';
import { Member } from '../../data/types';
import { colors, radius, spacing, typography } from '../../theme';
import { getMembershipStatus, MembershipStatus } from '../../utils/date';

type StatusFilter = 'all' | MembershipStatus;

const FILTER_OPTIONS: { key: StatusFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'expiring', label: 'Expiring' },
  { key: 'expired', label: 'Expired' },
];

export default function AdminDashboardScreen() {
  const router = useRouter();
  const { members } = useMembers();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<StatusFilter>('all');

  const counts = useMemo(() => {
    let active = 0;
    let expiring = 0;
    let expired = 0;

    for (const member of members) {
      const status = getMembershipStatus(member.expiryDate);
      if (status === 'active') active += 1;
      else if (status === 'expiring') expiring += 1;
      else expired += 1;
    }

    return {
      total: members.length,
      active,
      expiring,
      expired,
    };
  }, [members]);

  const filteredMembers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const digitQuery = query.replace(/\D/g, '');

    return members.filter((member) => {
      const status = getMembershipStatus(member.expiryDate);
      if (selectedFilter !== 'all' && status !== selectedFilter) {
        return false;
      }

      if (!query) return true;

      const nameMatches = member.name.toLowerCase().includes(query);
      const localDigits = member.phone.replace(/\D/g, '').slice(-10);
      const phoneMatches =
        (query.startsWith('+') && member.phone.toLowerCase().includes(query)) ||
        (digitQuery.length > 0 && localDigits.includes(digitQuery));

      return nameMatches || phoneMatches;
    });
  }, [members, searchQuery, selectedFilter]);

  const hasActiveFilters = searchQuery.trim().length > 0 || selectedFilter !== 'all';

  const renderMemberItem = ({ item }: { item: Member }) => (
    <MemberCard
      member={item}
      onPress={() =>
        router.push({
          pathname: '/admin/member/[id]',
          params: { id: item.id },
        })
      }
    />
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.container}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <View style={styles.titleBlock}>
            <Text style={styles.title} numberOfLines={1}>
              Dashboard
            </Text>
            <Text style={styles.subtitle} numberOfLines={1}>
              IRONPULSE Admin
            </Text>
          </View>

          <View style={styles.topActions}>
            <Pressable
              style={styles.iconBtn}
              onPress={() => router.push('/admin/payments')}
              accessibilityLabel="Payments"
            >
              <Ionicons name="wallet-outline" size={20} color={colors.text} />
            </Pressable>

            <Pressable
              style={styles.iconBtn}
              onPress={() => router.push('/admin/diet-plans')}
              accessibilityLabel="Diet Plans"
            >
              <Ionicons
                name="restaurant-outline"
                size={20}
                color={colors.text}
              />
            </Pressable>

            <Pressable
              style={styles.iconBtn}
              onPress={() => router.push('/admin/reminders')}
              accessibilityLabel="Reminders"
            >
              <Ionicons
                name="notifications-outline"
                size={20}
                color={colors.text}
              />
            </Pressable>

            <Pressable
              style={styles.iconBtn}
              onPress={() => router.push('/admin/profile')}
              accessibilityLabel="Profile"
            >
              <Ionicons
                name="person-circle-outline"
                size={22}
                color={colors.accent}
              />
            </Pressable>
          </View>
        </View>

        {/* Status Counts */}
        <View style={styles.statsRow}>
          <Pressable
            style={[
              styles.statCard,
              selectedFilter === 'all' && styles.statCardSelected,
            ]}
            onPress={() => setSelectedFilter('all')}
          >
            <Text style={styles.statValue}>{counts.total}</Text>
            <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit>
              Total
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.statCard,
              selectedFilter === 'active' && styles.statCardSelected,
            ]}
            onPress={() => setSelectedFilter('active')}
          >
            <Text style={[styles.statValue, { color: colors.accent }]}>
              {counts.active}
            </Text>
            <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit>
              Active
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.statCard,
              selectedFilter === 'expiring' && styles.statCardSelected,
            ]}
            onPress={() => setSelectedFilter('expiring')}
          >
            <Text style={[styles.statValue, { color: colors.warning }]}>
              {counts.expiring}
            </Text>
            <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit>
              Expiring
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.statCard,
              selectedFilter === 'expired' && styles.statCardSelected,
            ]}
            onPress={() => setSelectedFilter('expired')}
          >
            <Text style={[styles.statValue, { color: colors.danger }]}>
              {counts.expired}
            </Text>
            <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit>
              Expired
            </Text>
          </Pressable>
        </View>

        {/* Search Input */}
        <Input
          placeholder="Search by name or phone..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          containerStyle={styles.searchContainer}
          leftIcon={
            <Ionicons name="search-outline" size={18} color={colors.muted} />
          }
          rightElement={
            searchQuery.length > 0 ? (
              <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                <Ionicons
                  name="close-circle"
                  size={18}
                  color={colors.muted}
                />
              </Pressable>
            ) : null
          }
        />

        {/* Filter Chips */}
        <View style={styles.chipsWrapper}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {FILTER_OPTIONS.map((option) => {
              const active = selectedFilter === option.key;
              return (
                <Pressable
                  key={option.key}
                  onPress={() => setSelectedFilter(option.key)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Member List */}
        <FlatList
          data={filteredMembers}
          keyExtractor={(item) => item.id}
          renderItem={renderMemberItem}
          contentContainerStyle={[
            styles.listContent,
            filteredMembers.length === 0 && styles.emptyListContent,
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <EmptyState
              icon={
                <Ionicons
                  name="people-outline"
                  size={26}
                  color={colors.accent}
                />
              }
              title="No matching members"
              description={
                hasActiveFilters
                  ? 'Try a different name, phone number, or status filter.'
                  : 'No members added yet.'
              }
              actionLabel={hasActiveFilters ? 'Clear Filters' : undefined}
              onAction={
                hasActiveFilters
                  ? () => {
                      setSearchQuery('');
                      setSelectedFilter('all');
                    }
                  : undefined
              }
            />
          }
        />

        {/* Floating + Button */}
        <Pressable
          style={({ pressed }) => [
            styles.fab,
            pressed && styles.fabPressed,
          ]}
          onPress={() => router.push('/admin/member-form')}
          accessibilityLabel="Add Member"
        >
          <Ionicons name="add" size={28} color={colors.accentText} />
        </Pressable>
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
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  titleBlock: {
    flex: 1,
    marginRight: spacing.sm,
  },
  title: {
    ...typography.title,
    fontSize: 24,
  },
  subtitle: {
    ...typography.small,
    color: colors.accent,
    marginTop: 2,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    alignItems: 'center',
  },
  statCardSelected: {
    borderColor: colors.accent,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
  },
  statLabel: {
    ...typography.small,
    marginTop: 2,
  },
  searchContainer: {
    marginBottom: spacing.sm,
  },
  chipsWrapper: {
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
    paddingBottom: 96,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.xl,
    width: 56,
    height: 56,
    borderRadius: radius.full,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
  },
  fabPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
});
