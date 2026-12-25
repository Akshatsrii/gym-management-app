import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, {
  DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { Stack } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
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
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PaymentModeSelector,
} from '../../components';
import { useMembers } from '../../context/MemberContext';
import { Member, PaymentMode } from '../../data/types';
import { ApiError } from '../../services';
import { colors, radius, spacing, typography } from '../../theme';
import { formatDisplayDate, parseISODate, toISODate } from '../../utils/date';
import {
  getMemberPaymentBreakdown,
  getPendingAmount,
} from '../../utils/member';
import {
  buildReminderMessage,
  sendEmailMessage,
  sendWhatsAppMessage,
} from '../../utils/messaging';
import { sanitizeNumericInput } from '../../utils/validation';

type PaymentFilter = 'all' | 'paid' | 'due';

const FILTERS: { key: PaymentFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'paid', label: 'Paid' },
  { key: 'due', label: 'Due' },
];

export default function PaymentsScreen() {
  const { members, payments, recordPayment, getPaymentsForMember } =
    useMembers();
  const [filter, setFilter] = useState<PaymentFilter>('all');

  // Record payment modal state
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [amountText, setAmountText] = useState('');
  const [mode, setMode] = useState<PaymentMode>('UPI');
  const [date, setDate] = useState(toISODate(new Date()));
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [amountError, setAmountError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  const totals = useMemo(() => {
    let collected = 0;
    let pending = 0;
    let upiTotal = 0;
    let cashTotal = 0;
    for (const m of members) {
      collected += m.amountPaid;
      pending += getPendingAmount(m);
    }
    for (const p of payments) {
      if (p.mode === 'UPI') upiTotal += p.amount;
      else cashTotal += p.amount;
    }
    return { collected, pending, upiTotal, cashTotal };
  }, [members, payments]);

  const filteredMembers = useMemo(() => {
    if (filter === 'paid') {
      return members.filter((m) => getPendingAmount(m) === 0);
    }
    if (filter === 'due') {
      return members.filter((m) => getPendingAmount(m) > 0);
    }
    return members;
  }, [members, filter]);

  const openRecordModal = (member: Member) => {
    const due = getPendingAmount(member);
    setSelectedMember(member);
    setAmountText(String(due));
    setMode('UPI');
    setDate(toISODate(new Date()));
    setShowDatePicker(false);
    setAmountError(undefined);
  };

  const closeModal = () => {
    setSelectedMember(null);
    setAmountError(undefined);
  };

  const handleDateChange = (
    event: DateTimePickerEvent,
    picked?: Date
  ) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
    }
    if (event.type === 'dismissed' || !picked) return;
    setDate(toISODate(picked));
  };

  const handleSavePayment = async () => {
    if (!selectedMember) return;
    const due = getPendingAmount(selectedMember);
    const parsed = Number(amountText);

    if (!amountText.trim() || Number.isNaN(parsed) || parsed <= 0) {
      setAmountError('Enter an amount greater than 0');
      return;
    }
    if (parsed > due) {
      setAmountError(
        `Amount cannot exceed due balance (₹${due.toLocaleString('en-IN')})`
      );
      return;
    }

    setSaving(true);
    try {
      await recordPayment({
        memberId: selectedMember.id,
        amount: parsed,
        date,
        mode,
      });
      const memberName = selectedMember.name;
      closeModal();
      Alert.alert(
        'Payment Recorded',
        `₹${parsed.toLocaleString('en-IN')} (${mode}) recorded for ${memberName}.`
      );
    } catch (error) {
      if (error instanceof ApiError && error.field === 'amount') {
        setAmountError(error.message);
      } else {
        Alert.alert(
          'Payment Failed',
          error instanceof Error ? error.message : 'Unable to record payment.'
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const renderRow = ({ item }: { item: Member }) => {
    const due = getPendingAmount(item);
    const isPaid = due === 0;
    const { upiPaid, cashPaid } = getMemberPaymentBreakdown(
      item.id,
      getPaymentsForMember(item.id)
    );

    return (
      <Card style={styles.rowCard}>
        <View style={styles.rowHeader}>
          <View style={styles.nameCol}>
            <Text style={styles.memberName} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={styles.planText}>{item.plan} Plan</Text>
          </View>
          <Badge
            label={isPaid ? 'Paid' : 'Due'}
            variant={isPaid ? 'accent' : 'warning'}
            showDot
          />
        </View>

        <View style={styles.amountsGrid}>
          <View style={styles.amountCol}>
            <Text style={styles.amountLabel}>Total Fee</Text>
            <Text style={styles.amountValue}>
              ₹{item.totalFee.toLocaleString('en-IN')}
            </Text>
          </View>
          <View style={styles.amountCol}>
            <Text style={styles.amountLabel}>Paid</Text>
            <Text style={[styles.amountValue, { color: colors.accent }]}>
              ₹{item.amountPaid.toLocaleString('en-IN')}
            </Text>
          </View>
          <View style={[styles.amountCol, styles.amountRight]}>
            <Text style={styles.amountLabel}>Due</Text>
            <Text
              style={[
                styles.amountValue,
                { color: due > 0 ? colors.danger : colors.muted },
              ]}
            >
              ₹{due.toLocaleString('en-IN')}
            </Text>
          </View>
        </View>

        {upiPaid > 0 || cashPaid > 0 ? (
          <View style={styles.modeTagRow}>
            {upiPaid > 0 ? (
              <View style={[styles.modeTagPill, styles.upiTagPill]}>
                <Ionicons
                  name="qr-code-outline"
                  size={12}
                  color={colors.accent}
                />
                <Text style={styles.upiTagText}>
                  UPI: ₹{upiPaid.toLocaleString('en-IN')}
                </Text>
              </View>
            ) : null}
            {cashPaid > 0 ? (
              <View style={[styles.modeTagPill, styles.cashTagPill]}>
                <Ionicons name="cash-outline" size={12} color={colors.text} />
                <Text style={styles.cashTagText}>
                  Cash: ₹{cashPaid.toLocaleString('en-IN')}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {!isPaid ? (
          <View style={styles.rowActions}>
            <Button
              title="Record Payment"
              size="sm"
              onPress={() => openRecordModal(item)}
              style={styles.recordBtn}
            />
            <Pressable
              style={styles.remindIconBtn}
              onPress={() =>
                sendWhatsAppMessage(
                  item.phone,
                  item.name,
                  buildReminderMessage(item)
                )
              }
              accessibilityLabel="Send WhatsApp Fee Reminder"
            >
              <Ionicons
                name="logo-whatsapp"
                size={18}
                color={colors.accent}
              />
            </Pressable>
            <Pressable
              style={styles.remindIconBtn}
              onPress={() =>
                sendEmailMessage(
                  item.email,
                  item.name,
                  `Fee Reminder - Lean & Fit Gym (${item.name})`,
                  buildReminderMessage(item)
                )
              }
              accessibilityLabel="Send Email Fee Reminder"
            >
              <Ionicons name="mail-outline" size={18} color={colors.text} />
            </Pressable>
          </View>
        ) : null}
      </Card>
    );
  };

  const selectedDue = selectedMember ? getPendingAmount(selectedMember) : 0;

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <Stack.Screen options={{ title: 'Payments' }} />
      <View style={styles.container}>
        {/* Top Totals */}
        <View style={styles.totalsRow}>
          <Card style={styles.totalCard}>
            <Text style={styles.totalLabel}>Total Collected</Text>
            <Text style={[styles.totalValue, { color: colors.accent }]}>
              ₹{totals.collected.toLocaleString('en-IN')}
            </Text>
            <Text style={styles.totalSplitSub} numberOfLines={1}>
              UPI ₹{totals.upiTotal.toLocaleString('en-IN')} · Cash ₹
              {totals.cashTotal.toLocaleString('en-IN')}
            </Text>
          </Card>

          <Card style={styles.totalCard}>
            <Text style={styles.totalLabel}>Total Pending</Text>
            <Text style={[styles.totalValue, { color: colors.warning }]}>
              ₹{totals.pending.toLocaleString('en-IN')}
            </Text>
          </Card>
        </View>

        {/* Filter Chips */}
        <View style={styles.filterRow}>
          {FILTERS.map((opt) => {
            const active = filter === opt.key;
            return (
              <Pressable
                key={opt.key}
                onPress={() => setFilter(opt.key)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text
                  style={[styles.chipText, active && styles.chipTextActive]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Member Fee Rows */}
        <FlatList
          data={filteredMembers}
          keyExtractor={(item) => item.id}
          renderItem={renderRow}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.listContent,
            filteredMembers.length === 0 && styles.emptyContainer,
          ]}
          ListEmptyComponent={
            <EmptyState
              icon={
                <Ionicons
                  name="wallet-outline"
                  size={26}
                  color={colors.accent}
                />
              }
              title="No matching records"
              description="No members match this payment filter."
              actionLabel={filter !== 'all' ? 'Show All' : undefined}
              onAction={filter !== 'all' ? () => setFilter('all') : undefined}
            />
          }
        />
      </View>

      {/* Record Payment Modal */}
      <Modal
        visible={Boolean(selectedMember)}
        transparent
        animationType="fade"
        onRequestClose={closeModal}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            contentContainerStyle={styles.modalScroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Card variant="elevated" style={styles.modalCard}>
              <Text style={typography.heading}>Record Payment</Text>
              <Text style={styles.modalSubtext}>
                {selectedMember?.name} • Due balance: ₹
                {selectedDue.toLocaleString('en-IN')}
              </Text>

              <View style={styles.presetRow}>
                <Pressable
                  onPress={() => {
                    setAmountText(String(selectedDue));
                    setAmountError(undefined);
                  }}
                  style={[
                    styles.presetChip,
                    (Number(amountText) || 0) === selectedDue &&
                      styles.presetChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.presetText,
                      (Number(amountText) || 0) === selectedDue &&
                        styles.presetTextActive,
                    ]}
                  >
                    Pay Full Due (₹{selectedDue.toLocaleString('en-IN')})
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setAmountText('');
                    setAmountError(undefined);
                  }}
                  style={[
                    styles.presetChip,
                    (Number(amountText) || 0) !== selectedDue &&
                      styles.presetChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.presetText,
                      (Number(amountText) || 0) !== selectedDue &&
                        styles.presetTextActive,
                    ]}
                  >
                    Manual Amount
                  </Text>
                </Pressable>
              </View>

              <Input
                label="Amount Paying Now (₹)"
                placeholder="Enter amount"
                value={amountText}
                onChangeText={(t) => {
                  setAmountText(sanitizeNumericInput(t));
                  if (amountError) setAmountError(undefined);
                }}
                keyboardType="numeric"
                error={amountError}
              />

              <PaymentModeSelector
                value={mode}
                onChange={setMode}
                label="Paid Via (UPI Online / Cash)"
              />

              <View style={styles.remainingBox}>
                <Text style={styles.amountLabel}>Remaining After Payment</Text>
                <Text
                  style={[
                    styles.amountValue,
                    {
                      color:
                        Math.max(
                          0,
                          selectedDue - (Number(amountText) || 0)
                        ) === 0
                          ? colors.accent
                          : colors.warning,
                    },
                  ]}
                >
                  ₹
                  {Math.max(
                    0,
                    selectedDue - (Number(amountText) || 0)
                  ).toLocaleString('en-IN')}
                </Text>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Payment Date</Text>
                <Pressable
                  style={styles.dateButton}
                  onPress={() => setShowDatePicker((p) => !p)}
                >
                  <Ionicons
                    name="calendar-outline"
                    size={18}
                    color={colors.accent}
                  />
                  <Text style={styles.dateValue}>{formatDisplayDate(date)}</Text>
                  <Text style={styles.changeText}>Change</Text>
                </Pressable>

                {showDatePicker && Platform.OS !== 'web' ? (
                  <DateTimePicker
                    value={parseISODate(date)}
                    mode="date"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    themeVariant="dark"
                    onChange={handleDateChange}
                  />
                ) : null}

                {showDatePicker && Platform.OS === 'web' ? (
                  <View style={styles.webDateRow}>
                    <Button
                      title="-1 Day"
                      size="sm"
                      variant="secondary"
                      onPress={() => {
                        const d = parseISODate(date);
                        d.setDate(d.getDate() - 1);
                        setDate(toISODate(d));
                      }}
                    />
                    <Button
                      title="Today"
                      size="sm"
                      variant="secondary"
                      onPress={() => setDate(toISODate(new Date()))}
                    />
                    <Button
                      title="+1 Day"
                      size="sm"
                      variant="secondary"
                      onPress={() => {
                        const d = parseISODate(date);
                        d.setDate(d.getDate() + 1);
                        setDate(toISODate(d));
                      }}
                    />
                  </View>
                ) : null}
              </View>

              <View style={styles.modalActions}>
                <Button
                  title="Cancel"
                  variant="secondary"
                  onPress={closeModal}
                  style={styles.modalBtn}
                />
                <Button
                  title="Save Payment"
                  onPress={handleSavePayment}
                  loading={saving}
                  style={styles.modalBtn}
                />
              </View>
            </Card>
          </ScrollView>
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
    paddingTop: spacing.md,
  },
  totalsRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  totalCard: {
    flex: 1,
    gap: spacing.xs,
  },
  totalLabel: {
    ...typography.caption,
  },
  totalValue: {
    fontSize: 20,
    fontWeight: '700',
  },
  totalSplitSub: {
    ...typography.small,
    color: colors.muted,
  },
  filterRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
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
    paddingBottom: spacing.xxl,
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  rowCard: {
    marginBottom: spacing.md,
    gap: spacing.md,
  },
  rowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  nameCol: {
    flex: 1,
  },
  memberName: {
    ...typography.subheading,
  },
  planText: {
    ...typography.small,
    marginTop: 2,
  },
  amountsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  amountCol: {
    flex: 1,
  },
  amountRight: {
    alignItems: 'flex-end',
  },
  amountLabel: {
    ...typography.small,
    marginBottom: 2,
  },
  amountValue: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  modeTagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
  },
  modeTagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 3,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  upiTagPill: {
    backgroundColor: colors.accentMuted,
    borderColor: 'rgba(198, 244, 50, 0.35)',
  },
  upiTagText: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: '700',
  },
  cashTagPill: {
    backgroundColor: colors.background,
    borderColor: colors.border,
  },
  cashTagText: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '600',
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
  remainingBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.background,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  recordBtn: {
    flex: 1,
  },
  remindIconBtn: {
    width: 38,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
  },
  modalScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  webDateRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  modalCard: {
    gap: spacing.md,
  },
  modalSubtext: {
    ...typography.caption,
  },
  fieldGroup: {
    marginBottom: spacing.sm,
  },
  fieldLabel: {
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
    paddingVertical: spacing.md - 2,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  modeChipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  modeText: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: '700',
  },
  modeTextActive: {
    color: colors.accentText,
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 46,
    gap: spacing.sm,
  },
  dateValue: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
    fontWeight: '500',
  },
  changeText: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: '700',
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  modalBtn: {
    flex: 1,
  },
});
