import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, {
  DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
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
import { getDefaultPlanFee, PLAN_CATALOG } from '../../data/plans';
import { MembershipPlan, PaymentMode } from '../../data/types';
import { autoNotifyIfConfigured, ENV } from '../../services';
import { colors, radius, spacing, typography } from '../../theme';
import {
  computeExpiryDate,
  formatDisplayDate,
  parseISODate,
  toISODate,
} from '../../utils/date';
import { sanitizeNumericInput } from '../../utils/validation';

const PLANS: MembershipPlan[] = PLAN_CATALOG.map((p) => p.name);
type PaymentOption = 'full' | 'later' | 'manual';

export default function MemberSubscriptionScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    name?: string;
    phone?: string;
    email?: string;
    dateOfBirth?: string;
    address?: string;
  }>();

  const { plans, addMember } = useMembers();

  const memberName = (params.name ?? '').trim();
  const memberPhone = (params.phone ?? '').trim();
  const memberEmail = (params.email ?? '').trim();
  const memberDob = (params.dateOfBirth ?? '1998-01-01').trim();
  const memberAddress = (params.address ?? '').trim();

  const getPlanPrice = (planName: MembershipPlan): number => {
    const found = plans.find((p) => p.name === planName);
    return found ? found.price : getDefaultPlanFee(planName);
  };

  const getPlanId = (planName: MembershipPlan): string | undefined =>
    plans.find((p) => p.name === planName)?.id;

  const [plan, setPlan] = useState<MembershipPlan>('1 Month');
  const [startDate, setStartDate] = useState<string>(toISODate(new Date()));
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [totalFee, setTotalFee] = useState<string>(
    String(getPlanPrice('1 Month'))
  );

  const [paymentOption, setPaymentOption] = useState<PaymentOption>('full');
  const [paymentInput, setPaymentInput] = useState<string>(
    String(getPlanPrice('1 Month'))
  );
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('UPI');
  const [paymentError, setPaymentError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  const expiryDate = useMemo(
    () => computeExpiryDate(startDate, plan),
    [startDate, plan]
  );

  if (!memberName || !memberPhone || !memberEmail) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <Stack.Screen options={{ title: 'Subscription & Payment' }} />
        <EmptyState
          title="Member details missing"
          description="Fill in the member details first before selecting a plan and payment."
          actionLabel="Go to Step 1"
          onAction={() => router.replace('/admin/member-form')}
        />
      </SafeAreaView>
    );
  }

  const handleSelectPlan = (nextPlan: MembershipPlan) => {
    setPlan(nextPlan);
    const nextPrice = getPlanPrice(nextPlan);
    setTotalFee(String(nextPrice));
    setPaymentError(undefined);
    if (paymentOption === 'full') {
      setPaymentInput(String(nextPrice));
    } else if (paymentOption === 'later') {
      setPaymentInput('0');
    }
  };

  const handleDateChange = (
    event: DateTimePickerEvent,
    selectedDate?: Date
  ) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
    }
    if (event.type === 'dismissed' || !selectedDate) return;
    setStartDate(toISODate(selectedDate));
  };

  const shiftStartDate = (days: number) => {
    const current = parseISODate(startDate);
    current.setDate(current.getDate() + days);
    setStartDate(toISODate(current));
  };

  const handleSelectPaymentOption = (option: PaymentOption) => {
    setPaymentOption(option);
    setPaymentError(undefined);
    if (option === 'full') {
      setPaymentInput(totalFee);
    } else if (option === 'later') {
      setPaymentInput('0');
    } else if (paymentInput.trim() === totalFee || paymentInput.trim() === '0') {
      setPaymentInput('');
    }
  };

  const parsedTotal = Math.max(0, Number(totalFee) || 0);
  const parsedPayNow =
    paymentInput.trim() === '' ? 0 : Math.max(0, Number(paymentInput) || 0);
  const remainingDue = Math.max(0, parsedTotal - parsedPayNow);

  const handleConfirmAddMember = async () => {
    if (parsedTotal <= 0) {
      setPaymentError('Total fee must be greater than 0.');
      return;
    }

    const rawPaid =
      paymentInput.trim() === '' ? 0 : Number(paymentInput);
    if (Number.isNaN(rawPaid) || rawPaid < 0) {
      setPaymentError('Enter a valid amount (0 or more).');
      return;
    }
    if (rawPaid > parsedTotal) {
      setPaymentError(
        `Amount cannot exceed plan fee (₹${parsedTotal.toLocaleString('en-IN')}).`
      );
      return;
    }

    setSaving(true);
    try {
      const createdMember = await addMember(
        {
          name: memberName,
          phone: memberPhone,
          email: memberEmail,
          dateOfBirth: memberDob,
          address: memberAddress,
          planId: getPlanId(plan),
          plan,
          totalFee: parsedTotal,
          amountPaid: rawPaid,
          startDate,
          expiryDate,
        },
        paymentMode
      );

      void autoNotifyIfConfigured(createdMember.id, 'plan_summary');

      if (router.canDismiss()) {
        router.dismissAll();
      }
      router.replace('/admin');
    } catch (error) {
      Alert.alert(
        'Could Not Add Member',
        error instanceof Error ? error.message : 'Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <Stack.Screen options={{ title: 'Subscription & Payment (2/2)' }} />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Back & Step Progress Bar */}
          <View style={styles.topRow}>
            <Pressable
              onPress={() => {
                if (router.canGoBack()) router.back();
                else router.replace('/admin');
              }}
              style={({ pressed }) => [
                styles.backBtn,
                pressed && { opacity: 0.78 },
              ]}
            >
              <Ionicons name="arrow-back" size={16} color={colors.text} />
              <Text style={styles.backBtnText}>Back</Text>
            </Pressable>

            <View style={styles.stepBar}>
              <View style={[styles.stepPill, styles.stepDone]}>
                <Ionicons
                  name="checkmark-circle"
                  size={14}
                  color={colors.accent}
                />
                <Text style={styles.stepDoneText}>1. Details</Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={14}
                color={colors.muted}
              />
              <View style={[styles.stepPill, styles.stepActive]}>
                <Text style={styles.stepActiveText}>2. Plan &amp; Pay</Text>
              </View>
            </View>
          </View>

          {/* Saved Details Summary */}
          <Card style={styles.savedCard}>
            <View style={styles.savedHeader}>
              <View style={styles.savedIdentity}>
                <Text style={styles.savedName} numberOfLines={1}>
                  {memberName}
                </Text>
                <Text style={styles.savedMeta} numberOfLines={1}>
                  {memberPhone} · {memberEmail}
                </Text>
              </View>
              <Pressable
                onPress={() => router.back()}
                style={styles.editLinkBtn}
                hitSlop={8}
              >
                <Text style={styles.editLinkText}>Edit</Text>
              </Pressable>
            </View>
          </Card>

          {/* Section 1: Subscription Plan */}
          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>1. Select Subscription Plan</Text>

            <View style={styles.planGrid}>
              {PLANS.map((option) => {
                const selected = plan === option;
                const price = getPlanPrice(option);
                return (
                  <Pressable
                    key={option}
                    onPress={() => handleSelectPlan(option)}
                    style={[
                      styles.planCard,
                      selected && styles.planCardSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.planName,
                        selected && styles.planTextSelected,
                      ]}
                      numberOfLines={1}
                    >
                      {option}
                    </Text>
                    <Text
                      style={[
                        styles.planPrice,
                        selected && styles.planTextSelected,
                      ]}
                    >
                      ₹{price.toLocaleString('en-IN')}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.dateGrid}>
              <View style={styles.dateCol}>
                <Text style={styles.fieldLabel}>Start Date</Text>
                <Pressable
                  style={styles.dateButton}
                  onPress={() => setShowDatePicker((p) => !p)}
                >
                  <Ionicons
                    name="calendar-outline"
                    size={16}
                    color={colors.accent}
                  />
                  <Text style={styles.dateValue} numberOfLines={1}>
                    {formatDisplayDate(startDate)}
                  </Text>
                </Pressable>
              </View>

              <View style={styles.dateCol}>
                <Text style={styles.fieldLabel}>Expiry Date</Text>
                <View style={styles.expiryPill}>
                  <Ionicons
                    name="time-outline"
                    size={16}
                    color={colors.muted}
                  />
                  <Text style={styles.expiryValue} numberOfLines={1}>
                    {formatDisplayDate(expiryDate)}
                  </Text>
                </View>
              </View>
            </View>

            {showDatePicker && Platform.OS !== 'web' ? (
              <View style={styles.pickerContainer}>
                <DateTimePicker
                  value={parseISODate(startDate)}
                  mode="date"
                  display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                  themeVariant="dark"
                  onChange={handleDateChange}
                />
                {Platform.OS === 'ios' ? (
                  <Button
                    title="Done"
                    size="sm"
                    variant="secondary"
                    onPress={() => setShowDatePicker(false)}
                  />
                ) : null}
              </View>
            ) : null}

            {showDatePicker && Platform.OS === 'web' ? (
              <View style={styles.webDateRow}>
                <Button
                  title="-1 Day"
                  size="sm"
                  variant="secondary"
                  onPress={() => shiftStartDate(-1)}
                />
                <Button
                  title="Today"
                  size="sm"
                  variant="secondary"
                  onPress={() => setStartDate(toISODate(new Date()))}
                />
                <Button
                  title="+1 Day"
                  size="sm"
                  variant="secondary"
                  onPress={() => shiftStartDate(1)}
                />
              </View>
            ) : null}

            {ENV.USE_MOCK_API ? (
              <Input
                label="Custom Total Fee (₹)"
                value={totalFee}
                onChangeText={(t) => {
                  const clean = sanitizeNumericInput(t);
                  setTotalFee(clean);
                  if (paymentOption === 'full') setPaymentInput(clean);
                }}
                keyboardType="numeric"
              />
            ) : null}
          </Card>

          {/* Section 2: Payment & UPI / Cash */}
          <Card style={styles.card}>
            <View style={styles.payHeader}>
              <Text style={styles.sectionTitle}>2. Payment & Mode</Text>
              <Badge
                label={
                  remainingDue === 0
                    ? 'Paid ✓'
                    : `Pending ₹${remainingDue.toLocaleString('en-IN')}`
                }
                variant={remainingDue === 0 ? 'accent' : 'warning'}
              />
            </View>

            <View style={styles.optionRow}>
              <Pressable
                onPress={() => handleSelectPaymentOption('full')}
                style={[
                  styles.optionChip,
                  paymentOption === 'full' && styles.optionChipSelected,
                ]}
              >
                <Text
                  style={[
                    styles.optionText,
                    paymentOption === 'full' && styles.optionTextSelected,
                  ]}
                >
                  Pay Full
                </Text>
              </Pressable>

              <Pressable
                onPress={() => handleSelectPaymentOption('later')}
                style={[
                  styles.optionChip,
                  paymentOption === 'later' && styles.optionChipSelected,
                ]}
              >
                <Text
                  style={[
                    styles.optionText,
                    paymentOption === 'later' && styles.optionTextSelected,
                  ]}
                >
                  Pay Later (₹0)
                </Text>
              </Pressable>

              <Pressable
                onPress={() => handleSelectPaymentOption('manual')}
                style={[
                  styles.optionChip,
                  paymentOption === 'manual' && styles.optionChipSelected,
                ]}
              >
                <Text
                  style={[
                    styles.optionText,
                    paymentOption === 'manual' && styles.optionTextSelected,
                  ]}
                >
                  Manual
                </Text>
              </Pressable>
            </View>

            <Input
              label="Amount Paying Now (₹)"
              placeholder="Enter amount (e.g. 500)"
              value={paymentInput}
              onChangeText={(text) => {
                setPaymentInput(sanitizeNumericInput(text));
                setPaymentOption('manual');
                if (paymentError) setPaymentError(undefined);
              }}
              keyboardType="numeric"
              error={paymentError}
            />

            <PaymentModeSelector
              value={paymentMode}
              onChange={setPaymentMode}
              label="Paid Via (UPI Online / Cash)"
              disabled={paymentOption === 'later' && parsedPayNow === 0}
            />

            <View style={styles.summaryBox}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Plan Fee</Text>
                <Text style={styles.summaryVal}>
                  ₹{parsedTotal.toLocaleString('en-IN')}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>
                  Paying Now ({parsedPayNow > 0 ? paymentMode : 'None'})
                </Text>
                <Text style={[styles.summaryVal, { color: colors.accent }]}>
                  ₹{parsedPayNow.toLocaleString('en-IN')}
                </Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabelStrong}>Remaining Balance</Text>
                <Text
                  style={[
                    styles.summaryValStrong,
                    {
                      color:
                        remainingDue > 0 ? colors.warning : colors.accent,
                    },
                  ]}
                >
                  ₹{remainingDue.toLocaleString('en-IN')}
                </Text>
              </View>
            </View>

            <View style={styles.bottomActions}>
              <Button
                title="← Back"
                variant="secondary"
                disabled={saving}
                onPress={() => {
                  if (router.canGoBack()) router.back();
                  else router.replace('/admin');
                }}
                style={styles.backActionBtn}
              />
              <Button
                title="Confirm & Add Member"
                onPress={handleConfirmAddMember}
                loading={saving}
                style={styles.confirmActionBtn}
              />
            </View>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
    gap: spacing.md,
  },
  stepBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  stepPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 5,
    paddingHorizontal: spacing.md - 2,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  stepDone: {
    backgroundColor: colors.card,
    borderColor: colors.border,
  },
  stepDoneText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  stepActive: {
    backgroundColor: colors.accentMuted,
    borderColor: colors.accent,
  },
  stepActiveText: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  savedCard: {
    paddingVertical: spacing.md,
  },
  savedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  savedIdentity: {
    flex: 1,
  },
  savedName: {
    ...typography.subheading,
  },
  savedMeta: {
    ...typography.small,
    marginTop: 2,
  },
  editLinkBtn: {
    paddingVertical: 5,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  editLinkText: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  card: {
    gap: spacing.md,
  },
  sectionTitle: {
    ...typography.subheading,
    fontSize: 15,
  },
  planGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  planCard: {
    width: '48.5%',
    paddingVertical: spacing.md - 2,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 2,
  },
  planCardSelected: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  planName: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  planPrice: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '700',
  },
  planTextSelected: {
    color: colors.accentText,
  },
  dateGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  dateCol: {
    flex: 1,
  },
  fieldLabel: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: spacing.xs + 2,
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 44,
  },
  dateValue: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  expiryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 44,
    opacity: 0.85,
  },
  expiryValue: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  pickerContainer: {
    gap: spacing.sm,
  },
  webDateRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  payHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  optionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  optionChip: {
    flex: 1,
    paddingVertical: spacing.sm + 1,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  optionChipSelected: {
    backgroundColor: colors.accentMuted,
    borderColor: colors.accent,
  },
  optionText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  optionTextSelected: {
    color: colors.accent,
  },
  summaryBox: {
    backgroundColor: colors.background,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.xs + 2,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    ...typography.caption,
    color: colors.muted,
  },
  summaryVal: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 2,
  },
  summaryLabelStrong: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  summaryValStrong: {
    fontSize: 16,
    fontWeight: '800',
  },
  topRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  backBtnText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  bottomActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  backActionBtn: {
    flex: 0.85,
  },
  confirmActionBtn: {
    flex: 1.65,
  },
});
