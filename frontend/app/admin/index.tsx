import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  ImageBackground,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Button,
  Card,
  EmptyState,
  Input,
  MemberCard,
  PaymentModeSelector,
} from '../../components';
import { useMembers } from '../../context/MemberContext';
import { Member, PaymentMode } from '../../data/types';
import { colors, radius, spacing, typography } from '../../theme';
import {
  getMembershipStatus,
  MembershipStatus,
  toISODate,
} from '../../utils/date';
import {
  getMemberPaymentBreakdown,
  getPendingAmount,
} from '../../utils/member';
import {
  buildCompleteSummaryMessage,
  sendEmailMessage,
  sendWhatsAppMessage,
} from '../../utils/messaging';
import { sanitizeNumericInput } from '../../utils/validation';

type StatusFilter = 'all' | MembershipStatus | 'due' | 'paid';

const FILTER_OPTIONS: { key: StatusFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'due', label: 'Pending Fee' },
  { key: 'paid', label: 'Paid' },
  { key: 'active', label: 'Active' },
  { key: 'expiring', label: 'Expiring' },
  { key: 'expired', label: 'Expired' },
];

export default function AdminDashboardScreen() {
  const router = useRouter();
  const { members, recordPayment, getPaymentsForMember } = useMembers();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<StatusFilter>('all');

  // Inline Quick Payment modal state
  const [payMember, setPayMember] = useState<Member | null>(null);
  const [payAmountText, setPayAmountText] = useState('');
  const [payMode, setPayMode] = useState<PaymentMode>('UPI');
  const [payError, setPayError] = useState<string | undefined>();
  const [paySaving, setPaySaving] = useState(false);

  const stats = useMemo(() => {
    let active = 0;
    let expiring = 0;
    let expired = 0;
    let dueCount = 0;
    let reminderCount = 0;
    let totalCollected = 0;
    let totalPending = 0;

    for (const member of members) {
      const status = getMembershipStatus(member.expiryDate);
      const due = getPendingAmount(member);

      if (status === 'active') active += 1;
      else if (status === 'expiring') expiring += 1;
      else expired += 1;

      if (due > 0) dueCount += 1;
      if (status === 'expiring' || status === 'expired' || due > 0) {
        reminderCount += 1;
      }

      totalCollected += member.amountPaid;
      totalPending += due;
    }

    return {
      total: members.length,
      active,
      expiring,
      expired,
      dueCount,
      reminderCount,
      totalCollected,
      totalPending,
    };
  }, [members]);

  const filteredMembers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const digitQuery = query.replace(/\D/g, '');

    return members.filter((member) => {
      const status = getMembershipStatus(member.expiryDate);
      if (selectedFilter === 'due') {
        if (getPendingAmount(member) <= 0) return false;
      } else if (selectedFilter === 'paid') {
        if (getPendingAmount(member) > 0) return false;
      } else if (selectedFilter !== 'all' && status !== selectedFilter) {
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

  const hasActiveFilters =
    searchQuery.trim().length > 0 || selectedFilter !== 'all';

  const handleQuickWhatsApp = (member: Member) =>
    sendWhatsAppMessage(
      member.phone,
      member.name,
      buildCompleteSummaryMessage(member)
    );

  const handleQuickEmail = (member: Member) =>
    sendEmailMessage(
      member.email,
      member.name,
      `Gym Plan & Diet Summary - Lean & Fit Gym (${member.name})`,
      buildCompleteSummaryMessage(member)
    );

  const openQuickPayModal = (member: Member) => {
    const due = getPendingAmount(member);
    setPayMember(member);
    setPayAmountText(String(due));
    setPayMode('UPI');
    setPayError(undefined);
  };

  const closeQuickPayModal = () => {
    if (paySaving) return;
    setPayMember(null);
    setPayError(undefined);
  };

  const handleConfirmQuickPay = async () => {
    if (!payMember) return;
    const due = getPendingAmount(payMember);
    const parsed = Number(payAmountText);

    if (!payAmountText.trim() || Number.isNaN(parsed) || parsed <= 0) {
      setPayError('Enter an amount greater than 0');
      return;
    }
    if (parsed > due) {
      setPayError(
        `Amount cannot exceed due (₹${due.toLocaleString('en-IN')})`
      );
      return;
    }

    setPaySaving(true);
    try {
      await recordPayment({
        memberId: payMember.id,
        amount: parsed,
        date: toISODate(new Date()),
        mode: payMode,
      });

      const remaining = Math.max(0, due - parsed);
      const targetName = payMember.name;
      setPayMember(null);
      setPayError(undefined);
      Alert.alert(
        'Payment Recorded',
        remaining === 0
          ? `₹${parsed.toLocaleString('en-IN')} collected from ${targetName}. Status is now Paid.`
          : `₹${parsed.toLocaleString('en-IN')} collected from ${targetName}. Remaining due: ₹${remaining.toLocaleString('en-IN')}.`
      );
    } catch (error) {
      Alert.alert(
        'Payment Failed',
        error instanceof Error ? error.message : 'Unable to record payment.'
      );
    } finally {
      setPaySaving(false);
    }
  };

  const activeDue = payMember ? getPendingAmount(payMember) : 0;
  const activeBreakdown = payMember
    ? getMemberPaymentBreakdown(payMember.id, getPaymentsForMember(payMember.id))
    : { upiPaid: 0, cashPaid: 0, latestMode: null };
  const enteredPay = Math.max(0, Number(payAmountText) || 0);
  const remainingAfterPay = Math.max(0, activeDue - enteredPay);

  const renderMemberItem = ({ item }: { item: Member }) => (
    <MemberCard
      member={item}
      payments={getPaymentsForMember(item.id)}
      onPress={() =>
        router.push({
          pathname: '/admin/member/[id]',
          params: { id: item.id },
        })
      }
      onPayDue={() => openQuickPayModal(item)}
      onWhatsApp={() => handleQuickWhatsApp(item)}
      onEmail={() => handleQuickEmail(item)}
    />
  );

  const listHeader = (
    <View>
      {/* Gym Hero Banner */}
      <ImageBackground
        source={require('../../assets/gym-hero.jpg')}
        style={styles.heroBanner}
        imageStyle={styles.heroImage}
        resizeMode="cover"
      >
        <View style={styles.heroOverlay}>
          <View style={styles.heroTopRow}>
            <View style={styles.heroTag}>
              <Text style={styles.heroTagText}>GYM OVERVIEW</Text>
            </View>
            <Text style={styles.heroActiveText}>
              {stats.active} Active / {stats.total} Total
            </Text>
          </View>

          <View style={styles.heroMetricsRow}>
            <View style={styles.heroMetric}>
              <Text style={styles.heroMetricLabel}>Collected Fees</Text>
              <Text style={styles.heroCollectedValue}>
                ₹{stats.totalCollected.toLocaleString('en-IN')}
              </Text>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroMetric}>
              <Text style={styles.heroMetricLabel}>Pending Dues</Text>
              <Text style={styles.heroPendingValue}>
                ₹{stats.totalPending.toLocaleString('en-IN')}
              </Text>
            </View>
          </View>
        </View>
      </ImageBackground>

      {/* Easy Labeled Quick Actions (2x2 Grid) */}
      <Text style={styles.sectionHeading}>Quick Actions</Text>
      <View style={styles.actionsGrid}>
        <Pressable
          style={({ pressed }) => [
            styles.actionTile,
            pressed && styles.pressed,
          ]}
          onPress={() => router.push('/admin/member-form')}
        >
          <View style={[styles.actionIconBox, styles.accentIconBox]}>
            <Ionicons
              name="person-add-outline"
              size={20}
              color={colors.accent}
            />
          </View>
          <View style={styles.actionTextCol}>
            <Text style={styles.actionTitle} numberOfLines={1}>
              Add Member
            </Text>
            <Text style={styles.actionSub} numberOfLines={1}>
              New registration
            </Text>
          </View>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.actionTile,
            pressed && styles.pressed,
          ]}
          onPress={() => router.push('/admin/payments')}
        >
          <View style={[styles.actionIconBox, styles.warningIconBox]}>
            <Ionicons name="wallet-outline" size={20} color={colors.warning} />
          </View>
          <View style={styles.actionTextCol}>
            <Text style={styles.actionTitle} numberOfLines={1}>
              Collect Fees
            </Text>
            <Text style={styles.actionSub} numberOfLines={1}>
              {stats.dueCount} pending due
            </Text>
          </View>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.actionTile,
            pressed && styles.pressed,
          ]}
          onPress={() => router.push('/admin/diet-plans')}
        >
          <View style={[styles.actionIconBox, styles.accentIconBox]}>
            <Ionicons
              name="restaurant-outline"
              size={20}
              color={colors.accent}
            />
          </View>
          <View style={styles.actionTextCol}>
            <Text style={styles.actionTitle} numberOfLines={1}>
              Diet Plans
            </Text>
            <Text style={styles.actionSub} numberOfLines={1}>
              Create & share
            </Text>
          </View>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.actionTile,
            pressed && styles.pressed,
          ]}
          onPress={() => router.push('/admin/reminders')}
        >
          <View style={[styles.actionIconBox, styles.dangerIconBox]}>
            <Ionicons
              name="notifications-outline"
              size={20}
              color={colors.danger}
            />
          </View>
          <View style={styles.actionTextCol}>
            <Text style={styles.actionTitle} numberOfLines={1}>
              Reminders
            </Text>
            <Text style={styles.actionSub} numberOfLines={1}>
              {stats.reminderCount} WhatsApp/Mail
            </Text>
          </View>
        </Pressable>
      </View>

      {/* Status Counts */}
      <Text style={styles.sectionHeading}>Members ({stats.total})</Text>
      <View style={styles.statsRow}>
        <Pressable
          style={[
            styles.statCard,
            selectedFilter === 'all' && styles.statCardSelected,
          ]}
          onPress={() => setSelectedFilter('all')}
        >
          <Text style={styles.statValue}>{stats.total}</Text>
          <Text
            style={styles.statLabel}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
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
            {stats.active}
          </Text>
          <Text
            style={styles.statLabel}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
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
            {stats.expiring}
          </Text>
          <Text
            style={styles.statLabel}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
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
            {stats.expired}
          </Text>
          <Text
            style={styles.statLabel}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            Expired
          </Text>
        </Pressable>
      </View>

      {/* Search Input */}
      <Input
        placeholder="Search member by name or phone..."
        value={searchQuery}
        onChangeText={setSearchQuery}
        containerStyle={styles.searchContainer}
        leftIcon={
          <Ionicons name="search-outline" size={18} color={colors.muted} />
        }
        rightElement={
          searchQuery.length > 0 ? (
            <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.muted} />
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
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.container}>
        {/* Pinned Brand Top Bar */}
        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            <Image
              source={require('../../assets/gym-logo.jpg')}
              style={styles.topLogo}
              resizeMode="cover"
            />
            <View style={styles.titleBlock}>
              <Text style={styles.title} numberOfLines={1}>
                LEAN &amp; FIT GYM
              </Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                Gym Admin Console
              </Text>
            </View>
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.profilePill,
              pressed && styles.pressed,
            ]}
            onPress={() => router.push('/admin/profile')}
            accessibilityLabel="Admin Profile"
          >
            <Ionicons
              name="person-circle-outline"
              size={20}
              color={colors.accent}
            />
            <Text style={styles.profileText}>Profile</Text>
          </Pressable>
        </View>

        {/* Scrollable Dashboard + Member List */}
        <FlatList
          data={filteredMembers}
          keyExtractor={(item) => item.id}
          renderItem={renderMemberItem}
          ListHeaderComponent={listHeader}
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
                  : 'Tap + below to add your first gym member.'
              }
              actionLabel={hasActiveFilters ? 'Clear Filters' : 'Add Member'}
              onAction={
                hasActiveFilters
                  ? () => {
                      setSearchQuery('');
                      setSelectedFilter('all');
                    }
                  : () => router.push('/admin/member-form')
              }
            />
          }
        />

        {/* Floating + Button */}
        <Pressable
          style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
          onPress={() => router.push('/admin/member-form')}
          accessibilityLabel="Add Member"
        >
          <Ionicons name="add" size={28} color={colors.accentText} />
        </Pressable>
      </View>

      {/* Quick Collect Payment Modal */}
      <Modal
        visible={Boolean(payMember)}
        transparent
        animationType="fade"
        onRequestClose={closeQuickPayModal}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <Card variant="elevated" style={styles.modalCard}>
            <Text style={typography.heading}>Collect Payment</Text>
            {payMember ? (
              <>
                <Text style={styles.modalSub}>
                  {payMember.name} · {payMember.plan}
                </Text>

                <View style={styles.dueSummaryBox}>
                  <View style={styles.dueSummaryRow}>
                    <Text style={styles.dueSummaryLabel}>Plan Total</Text>
                    <Text style={styles.dueSummaryVal}>
                      ₹{payMember.totalFee.toLocaleString('en-IN')}
                    </Text>
                  </View>
                  <View style={styles.dueSummaryRow}>
                    <Text style={styles.dueSummaryLabel}>Paid So Far</Text>
                    <Text style={styles.dueSummaryVal}>
                      ₹{payMember.amountPaid.toLocaleString('en-IN')}
                    </Text>
                  </View>
                  {activeBreakdown.upiPaid > 0 ||
                  activeBreakdown.cashPaid > 0 ? (
                    <View style={styles.dueSummaryRow}>
                      <Text style={styles.dueSummaryLabel}>
                        UPI / Cash Split
                      </Text>
                      <Text style={styles.dueSplitVal}>
                        UPI ₹{activeBreakdown.upiPaid.toLocaleString('en-IN')} ·
                        Cash ₹{activeBreakdown.cashPaid.toLocaleString('en-IN')}
                      </Text>
                    </View>
                  ) : null}
                  <View style={styles.dueSummaryRow}>
                    <Text style={styles.dueSummaryLabel}>Current Due</Text>
                    <Text
                      style={[
                        styles.dueSummaryVal,
                        { color: colors.warning },
                      ]}
                    >
                      ₹{activeDue.toLocaleString('en-IN')}
                    </Text>
                  </View>
                </View>

                <View style={styles.presetRow}>
                  <Pressable
                    onPress={() => {
                      setPayAmountText(String(activeDue));
                      setPayError(undefined);
                    }}
                    style={[
                      styles.presetChip,
                      enteredPay === activeDue && styles.presetChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        enteredPay === activeDue && styles.presetTextActive,
                      ]}
                    >
                      Pay Full Due (₹{activeDue.toLocaleString('en-IN')})
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setPayAmountText('');
                      setPayError(undefined);
                    }}
                    style={[
                      styles.presetChip,
                      enteredPay !== activeDue && styles.presetChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        enteredPay !== activeDue && styles.presetTextActive,
                      ]}
                    >
                      Manual Amount
                    </Text>
                  </Pressable>
                </View>

                <Input
                  label="Amount Paying Now (₹)"
                  placeholder="Enter amount"
                  value={payAmountText}
                  onChangeText={(text) => {
                    setPayAmountText(sanitizeNumericInput(text));
                    if (payError) setPayError(undefined);
                  }}
                  keyboardType="numeric"
                  error={payError}
                />

                <PaymentModeSelector
                  value={payMode}
                  onChange={setPayMode}
                  label="Paid Via (UPI Online / Cash)"
                />

                <View style={styles.remainingRow}>
                  <Text style={styles.dueSummaryLabel}>
                    Remaining After Payment
                  </Text>
                  <Text
                    style={[
                      styles.dueSummaryVal,
                      {
                        color:
                          remainingAfterPay === 0
                            ? colors.accent
                            : colors.warning,
                      },
                    ]}
                  >
                    ₹{remainingAfterPay.toLocaleString('en-IN')}
                  </Text>
                </View>

                <View style={styles.modalActions}>
                  <Button
                    title="Cancel"
                    variant="secondary"
                    disabled={paySaving}
                    onPress={closeQuickPayModal}
                    style={styles.modalBtn}
                  />
                  <Button
                    title="Save Payment"
                    onPress={handleConfirmQuickPay}
                    loading={paySaving}
                    style={styles.modalBtn}
                  />
                </View>
              </>
            ) : null}
          </Card>
        </KeyboardAvoidingView>
      </Modal>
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
  pressed: {
    opacity: 0.84,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: spacing.sm,
    gap: spacing.sm + 2,
  },
  topLogo: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  titleBlock: {
    flex: 1,
  },
  title: {
    ...typography.heading,
    fontSize: 19,
    letterSpacing: 1,
  },
  subtitle: {
    ...typography.small,
    color: colors.accent,
  },
  profilePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.md,
  },
  profileText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  heroBanner: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  heroImage: {
    borderRadius: radius.lg,
  },
  heroOverlay: {
    backgroundColor: 'rgba(18, 20, 23, 0.72)',
    padding: spacing.lg,
    gap: spacing.md,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  heroTag: {
    backgroundColor: colors.accentMuted,
    borderRadius: radius.full,
    paddingVertical: 3,
    paddingHorizontal: spacing.sm + 2,
  },
  heroTagText: {
    color: colors.accent,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  heroActiveText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  heroMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  heroMetric: {
    flex: 1,
  },
  heroDivider: {
    width: 1,
    height: 36,
    backgroundColor: colors.border,
    marginHorizontal: spacing.md,
  },
  heroMetricLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 2,
  },
  heroCollectedValue: {
    color: colors.accent,
    fontSize: 22,
    fontWeight: '800',
  },
  heroPendingValue: {
    color: colors.warning,
    fontSize: 22,
    fontWeight: '800',
  },
  sectionHeading: {
    ...typography.subheading,
    fontSize: 15,
    marginBottom: spacing.sm,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  actionTile: {
    width: '48.6%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  actionIconBox: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accentIconBox: {
    backgroundColor: colors.accentMuted,
  },
  warningIconBox: {
    backgroundColor: colors.warningMuted,
  },
  dangerIconBox: {
    backgroundColor: colors.dangerMuted,
  },
  actionTextCol: {
    flex: 1,
  },
  actionTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  actionSub: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.76)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    gap: spacing.md,
  },
  modalSub: {
    ...typography.caption,
  },
  dueSummaryBox: {
    backgroundColor: colors.background,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.xs,
  },
  dueSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dueSummaryLabel: {
    ...typography.caption,
    color: colors.muted,
  },
  dueSummaryVal: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  dueSplitVal: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  presetRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  presetChip: {
    flex: 1,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  presetChipActive: {
    backgroundColor: colors.accentMuted,
    borderColor: colors.accent,
  },
  presetText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  presetTextActive: {
    color: colors.accent,
  },
  modeHeading: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: spacing.xs + 2,
  },
  modeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  modeChip: {
    flex: 1,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  modeChipSelected: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  modeText: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '700',
  },
  modeTextSelected: {
    color: colors.accentText,
  },
  remainingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.background,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  modalBtn: {
    flex: 1,
  },
});
