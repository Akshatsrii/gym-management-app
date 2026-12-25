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
  const { members, payments, recordPayment, getPaymentsForMember } =
    useMembers();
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
    let paidCount = 0;
    let reminderCount = 0;
    let totalCollected = 0;
    let totalPending = 0;
    let upiCollected = 0;
    let cashCollected = 0;

    for (const member of members) {
      const status = getMembershipStatus(member.expiryDate);
      const due = getPendingAmount(member);

      if (status === 'active') active += 1;
      else if (status === 'expiring') expiring += 1;
      else expired += 1;

      if (due > 0) dueCount += 1;
      else paidCount += 1;

      if (status === 'expiring' || status === 'expired' || due > 0) {
        reminderCount += 1;
      }

      totalCollected += member.amountPaid;
      totalPending += due;
    }

    for (const payment of payments) {
      if (payment.mode === 'UPI') upiCollected += payment.amount;
      else cashCollected += payment.amount;
    }

    return {
      total: members.length,
      active,
      expiring,
      expired,
      dueCount,
      paidCount,
      reminderCount,
      totalCollected,
      totalPending,
      upiCollected,
      cashCollected,
    };
  }, [members, payments]);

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
          ? `₹${parsed.toLocaleString('en-IN')} (${payMode}) collected from ${targetName}. Status is now Paid.`
          : `₹${parsed.toLocaleString('en-IN')} (${payMode}) collected from ${targetName}. Remaining due: ₹${remaining.toLocaleString('en-IN')}.`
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

  const filterCountFor = (key: StatusFilter): number => {
    switch (key) {
      case 'all':
        return stats.total;
      case 'due':
        return stats.dueCount;
      case 'paid':
        return stats.paidCount;
      case 'active':
        return stats.active;
      case 'expiring':
        return stats.expiring;
      case 'expired':
        return stats.expired;
    }
  };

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
    <View style={styles.headerContent}>
      {/* Unified Revenue & Membership Card */}
      <ImageBackground
        source={require('../../assets/gym-hero.jpg')}
        style={styles.revenueCard}
        imageStyle={styles.revenueBgImage}
        resizeMode="cover"
      >
        <View style={styles.revenueOverlay}>
          <View style={styles.revenueTopRow}>
            <View style={styles.revenueCol}>
              <Text style={styles.revenueLabel}>Collected Fees</Text>
              <Text style={styles.revenueValue}>
                ₹{stats.totalCollected.toLocaleString('en-IN')}
              </Text>
              <Text style={styles.revenueSplit} numberOfLines={1}>
                UPI ₹{stats.upiCollected.toLocaleString('en-IN')} · Cash ₹
                {stats.cashCollected.toLocaleString('en-IN')}
              </Text>
            </View>

            <View style={styles.revenueRight}>
              <Text style={styles.revenueLabel}>Pending Dues</Text>
              <Text style={styles.pendingValue}>
                ₹{stats.totalPending.toLocaleString('en-IN')}
              </Text>
              <Text style={styles.pendingCount}>
                {stats.dueCount} member{stats.dueCount === 1 ? '' : 's'} due
              </Text>
            </View>
          </View>

          <View style={styles.healthStrip}>
            <Pressable
              style={[
                styles.healthItem,
                selectedFilter === 'all' && styles.healthItemActive,
              ]}
              onPress={() => setSelectedFilter('all')}
            >
              <Text style={styles.healthCount}>{stats.total}</Text>
              <Text style={styles.healthLabel}>Total</Text>
            </Pressable>

            <View style={styles.healthDivider} />

            <Pressable
              style={[
                styles.healthItem,
                selectedFilter === 'active' && styles.healthItemActive,
              ]}
              onPress={() => setSelectedFilter('active')}
            >
              <Text style={[styles.healthCount, { color: colors.accent }]}>
                {stats.active}
              </Text>
              <Text style={styles.healthLabel}>Active</Text>
            </Pressable>

            <View style={styles.healthDivider} />

            <Pressable
              style={[
                styles.healthItem,
                selectedFilter === 'expiring' && styles.healthItemActive,
              ]}
              onPress={() => setSelectedFilter('expiring')}
            >
              <Text style={[styles.healthCount, { color: colors.warning }]}>
                {stats.expiring}
              </Text>
              <Text style={styles.healthLabel}>Expiring</Text>
            </Pressable>

            <View style={styles.healthDivider} />

            <Pressable
              style={[
                styles.healthItem,
                selectedFilter === 'expired' && styles.healthItemActive,
              ]}
              onPress={() => setSelectedFilter('expired')}
            >
              <Text style={[styles.healthCount, { color: colors.danger }]}>
                {stats.expired}
              </Text>
              <Text style={styles.healthLabel}>Expired</Text>
            </Pressable>
          </View>
        </View>
      </ImageBackground>

      {/* Compact Quick Menu Strip */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.quickStrip}
      >
        <Pressable
          style={({ pressed }) => [
            styles.quickBtnPrimary,
            pressed && styles.pressed,
          ]}
          onPress={() => router.push('/admin/member-form')}
        >
          <Ionicons name="person-add" size={15} color={colors.accentText} />
          <Text style={styles.quickBtnPrimaryText}>Add Member</Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.quickBtn, pressed && styles.pressed]}
          onPress={() => router.push('/admin/payments')}
        >
          <Ionicons name="wallet-outline" size={15} color={colors.warning} />
          <Text style={styles.quickBtnText}>
            Payments ({stats.dueCount})
          </Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.quickBtn, pressed && styles.pressed]}
          onPress={() => router.push('/admin/diet-plans')}
        >
          <Ionicons
            name="restaurant-outline"
            size={15}
            color={colors.accent}
          />
          <Text style={styles.quickBtnText}>Diet Plans</Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.quickBtn, pressed && styles.pressed]}
          onPress={() => router.push('/admin/reminders')}
        >
          <Ionicons
            name="notifications-outline"
            size={15}
            color={colors.danger}
          />
          <Text style={styles.quickBtnText}>
            Reminders ({stats.reminderCount})
          </Text>
        </Pressable>
      </ScrollView>

      {/* Search & Filter Row */}
      <Input
        placeholder="Search by member name or phone..."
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

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        {FILTER_OPTIONS.map((option) => {
          const active = selectedFilter === option.key;
          const count = filterCountFor(option.key);
          return (
            <Pressable
              key={option.key}
              onPress={() => setSelectedFilter(option.key)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text
                style={[styles.chipText, active && styles.chipTextActive]}
              >
                {option.label} ({count})
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.container}>
        {/* Minimal Brand Header */}
        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            <Image
              source={require('../../assets/gym-logo.jpg')}
              style={styles.topLogo}
              resizeMode="cover"
            />
            <View style={styles.titleBlock}>
              <Text style={styles.title} numberOfLines={1}>
                Lean & Fit Gym
              </Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                Owner Console
              </Text>
            </View>
          </View>

          <View style={styles.topActions}>
            <Pressable
              style={({ pressed }) => [
                styles.iconActionBtn,
                pressed && styles.pressed,
              ]}
              onPress={() => router.push('/admin/reminders')}
              accessibilityLabel="Reminders"
            >
              <Ionicons
                name="notifications-outline"
                size={19}
                color={colors.text}
              />
              {stats.reminderCount > 0 ? <View style={styles.alertDot} /> : null}
            </Pressable>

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
            </Pressable>
          </View>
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
    opacity: 0.82,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.xs + 2,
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
    width: 36,
    height: 36,
    borderRadius: radius.md - 2,
    borderWidth: 1,
    borderColor: 'rgba(198, 244, 50, 0.35)',
  },
  titleBlock: {
    flex: 1,
  },
  title: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '500',
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconActionBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertDot: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.danger,
  },
  profilePill: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerContent: {
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  revenueCard: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  revenueBgImage: {
    borderRadius: radius.lg,
    opacity: 0.28,
  },
  revenueOverlay: {
    backgroundColor: 'rgba(20, 23, 28, 0.88)',
    padding: spacing.lg,
    gap: spacing.md + 2,
  },
  revenueTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  revenueCol: {
    flex: 1.2,
  },
  revenueRight: {
    flex: 0.9,
    alignItems: 'flex-end',
  },
  revenueLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  revenueValue: {
    color: colors.accent,
    fontSize: 24,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  revenueSplit: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '600',
    opacity: 0.85,
    marginTop: 2,
  },
  pendingValue: {
    color: colors.warning,
    fontSize: 20,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  pendingCount: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  healthStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(18, 20, 23, 0.72)',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.xs + 2,
  },
  healthItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  healthItemActive: {
    backgroundColor: 'rgba(198, 244, 50, 0.08)',
  },
  healthDivider: {
    width: 1,
    height: 22,
    backgroundColor: colors.border,
  },
  healthCount: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  healthLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  quickStrip: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  quickBtnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: spacing.sm + 1,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radius.full,
    backgroundColor: colors.accent,
  },
  quickBtnPrimaryText: {
    color: colors.accentText,
    fontSize: 12,
    fontWeight: '800',
  },
  quickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: spacing.sm + 1,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radius.full,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  quickBtnText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  searchContainer: {
    marginBottom: 0,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  chip: {
    paddingVertical: spacing.xs + 3,
    paddingHorizontal: spacing.md + 2,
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
    fontSize: 12,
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
