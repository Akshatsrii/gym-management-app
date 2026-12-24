import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, {
  DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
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
import { Button, Card, EmptyState, Input } from '../../components';
import { useMembers } from '../../context/MemberContext';
import { getDefaultPlanFee, PLAN_CATALOG } from '../../data/plans';
import { Member, MembershipPlan, PaymentMode } from '../../data/types';
import { ENV } from '../../services';
import { colors, radius, spacing, typography } from '../../theme';
import {
  computeExpiryDate,
  formatDisplayDate,
  parseISODate,
  toISODate,
} from '../../utils/date';
import {
  isDuplicatePhone,
  normalizeEmail,
  normalizePhone,
  sanitizeNumericInput,
  sanitizePhoneInput,
  validateEmail,
  validateName,
  validatePhone,
} from '../../utils/validation';

const PLANS: MembershipPlan[] = PLAN_CATALOG.map((p) => p.name);
const PAYMENT_MODES: PaymentMode[] = ['UPI', 'Cash'];

type PaymentOption = 'full' | 'later' | 'manual';

interface FormErrors {
  name?: string;
  phone?: string;
  email?: string;
  dateOfBirth?: string;
  address?: string;
  totalFee?: string;
  amountPaid?: string;
}

export default function MemberFormScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { members, plans, addMember, updateMember, getMemberById } =
    useMembers();

  const existingMember = id ? getMemberById(id) : undefined;
  const isEditing = Boolean(existingMember);

  const getPlanPrice = (planName: MembershipPlan): number => {
    const found = plans.find((p) => p.name === planName);
    return found ? found.price : getDefaultPlanFee(planName);
  };

  const getPlanId = (planName: MembershipPlan): string | undefined =>
    plans.find((p) => p.name === planName)?.id;

  const [name, setName] = useState(existingMember?.name ?? '');
  const [phone, setPhone] = useState(
    existingMember ? existingMember.phone.replace(/\D/g, '').slice(-10) : ''
  );
  const [email, setEmail] = useState(existingMember?.email ?? '');
  const [dateOfBirth, setDateOfBirth] = useState(
    existingMember?.dateOfBirth ?? '1998-01-01'
  );
  const [address, setAddress] = useState(existingMember?.address ?? '');
  const [plan, setPlan] = useState<MembershipPlan>(
    existingMember?.plan ?? '1 Month'
  );
  const [startDate, setStartDate] = useState<string>(
    existingMember?.startDate ?? toISODate(new Date())
  );
  const [totalFee, setTotalFee] = useState<string>(
    existingMember
      ? String(existingMember.totalFee)
      : String(getPlanPrice('1 Month'))
  );
  const [amountPaid, setAmountPaid] = useState<string>(
    existingMember ? String(existingMember.amountPaid) : ''
  );
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});

  // Step 2 payment modal state for new member creation
  const [paymentStepVisible, setPaymentStepVisible] = useState(false);
  const [paymentOption, setPaymentOption] = useState<PaymentOption>('full');
  const [paymentInput, setPaymentInput] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('UPI');
  const [paymentError, setPaymentError] = useState<string | undefined>();

  useEffect(() => {
    if (existingMember) {
      setName(existingMember.name);
      setPhone(existingMember.phone.replace(/\D/g, '').slice(-10));
      setEmail(existingMember.email);
      setDateOfBirth(existingMember.dateOfBirth ?? '1998-01-01');
      setAddress(existingMember.address);
      setPlan(existingMember.plan);
      setStartDate(existingMember.startDate.slice(0, 10));
      setTotalFee(String(existingMember.totalFee));
      setAmountPaid(String(existingMember.amountPaid));
      setErrors({});
    }
  }, [existingMember?.id]);

  useEffect(() => {
    if (!isEditing && !ENV.USE_MOCK_API && plans.length > 0) {
      setTotalFee(String(getPlanPrice(plan)));
    }
  }, [plans, isEditing, plan]);

  // Live read-only expiry calculation
  const expiryDate = useMemo(
    () => computeExpiryDate(startDate, plan),
    [startDate, plan]
  );

  const handlePlanChange = (nextPlan: MembershipPlan) => {
    setPlan(nextPlan);
    if (!isEditing || !ENV.USE_MOCK_API) {
      setTotalFee(String(getPlanPrice(nextPlan)));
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

  const validate = (requireAmountPaid: boolean): boolean => {
    const nextErrors: FormErrors = {};

    const nameErr = validateName(name);
    if (nameErr) nextErrors.name = nameErr;

    const phoneErr = validatePhone(phone);
    if (phoneErr) {
      nextErrors.phone = phoneErr;
    } else if (isDuplicatePhone(phone, members, existingMember?.id)) {
      nextErrors.phone = 'A member with this phone number already exists';
    }

    const emailErr = validateEmail(email);
    if (emailErr) nextErrors.email = emailErr;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth.trim())) {
      nextErrors.dateOfBirth = 'Enter date as YYYY-MM-DD (e.g. 1998-05-14)';
    }

    const parsedTotal = Number(totalFee);
    if (!totalFee.trim() || Number.isNaN(parsedTotal) || parsedTotal <= 0) {
      nextErrors.totalFee = 'Enter a valid total fee (> 0)';
    }

    if (requireAmountPaid) {
      const parsedPaid = amountPaid.trim() === '' ? 0 : Number(amountPaid);
      if (Number.isNaN(parsedPaid) || parsedPaid < 0) {
        nextErrors.amountPaid = 'Enter a valid amount paid';
      } else if (
        !Number.isNaN(parsedTotal) &&
        parsedTotal > 0 &&
        parsedPaid > parsedTotal
      ) {
        nextErrors.amountPaid = 'Amount paid cannot exceed total fee';
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSaveEdit = async () => {
    if (!validate(true) || !isEditing || !existingMember) return;

    setSaving(true);
    try {
      const parsedTotal = Number(totalFee);
      const parsedPaid = amountPaid.trim() === '' ? 0 : Number(amountPaid);
      const selectedPlanId = getPlanId(plan);

      const updatedPayload: Member = {
        ...existingMember,
        name: name.trim(),
        phone: `+91 ${normalizePhone(phone)}`,
        email: normalizeEmail(email),
        dateOfBirth: dateOfBirth.trim(),
        address: address.trim(),
        planId: selectedPlanId,
        plan,
        totalFee: parsedTotal,
        amountPaid: parsedPaid,
        startDate,
        expiryDate,
      };
      await updateMember(updatedPayload);

      Alert.alert(
        'Success',
        `${name.trim()}'s details have been updated.`,
        [{ text: 'OK', onPress: () => router.back() }]
      );
    } catch (error) {
      Alert.alert(
        'Error',
        error instanceof Error ? error.message : 'Could not update member.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleContinueToPayment = () => {
    if (!validate(false)) return;
    setPaymentOption('full');
    setPaymentInput(totalFee);
    setPaymentMode('UPI');
    setPaymentError(undefined);
    setPaymentStepVisible(true);
  };

  const handleSelectPaymentOption = (option: PaymentOption) => {
    setPaymentOption(option);
    setPaymentError(undefined);
    if (option === 'full') {
      setPaymentInput(totalFee);
    } else if (option === 'later') {
      setPaymentInput('0');
    }
  };

  const handleConfirmCreateMember = async () => {
    const parsedTotal = Number(totalFee);
    const parsedPaid =
      paymentInput.trim() === '' ? 0 : Number(paymentInput);

    if (Number.isNaN(parsedPaid) || parsedPaid < 0) {
      setPaymentError('Enter a valid amount (0 or more)');
      return;
    }
    if (parsedPaid > parsedTotal) {
      setPaymentError(
        `Amount cannot exceed plan fee (₹${parsedTotal.toLocaleString('en-IN')})`
      );
      return;
    }

    setSaving(true);
    try {
      const selectedPlanId = getPlanId(plan);
      await addMember(
        {
          name: name.trim(),
          phone: `+91 ${normalizePhone(phone)}`,
          email: normalizeEmail(email),
          dateOfBirth: dateOfBirth.trim(),
          address: address.trim(),
          planId: selectedPlanId,
          plan,
          totalFee: parsedTotal,
          amountPaid: parsedPaid,
          startDate,
          expiryDate,
        },
        paymentMode
      );

      setPaymentStepVisible(false);
      const remaining = Math.max(0, parsedTotal - parsedPaid);
      const statusSummary =
        remaining === 0
          ? 'Paid in full.'
          : `Paid ₹${parsedPaid.toLocaleString('en-IN')} · Pending ₹${remaining.toLocaleString('en-IN')}.`;

      Alert.alert(
        'Member Added',
        `${name.trim()} (${plan}) saved.\n${statusSummary}`,
        [{ text: 'OK', onPress: () => router.back() }]
      );
    } catch (error) {
      Alert.alert(
        'Error',
        error instanceof Error ? error.message : 'Could not save member.'
      );
    } finally {
      setSaving(false);
    }
  };

  const parsedPlanTotal = Math.max(0, Number(totalFee) || 0);
  const parsedPayNow = Math.max(0, Number(paymentInput) || 0);
  const liveRemainingDue = Math.max(0, parsedPlanTotal - parsedPayNow);

  if (id && !existingMember) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <Stack.Screen options={{ title: 'Edit Member' }} />
        <EmptyState
          title="Member not found"
          description="This member record is unavailable or was deleted."
          actionLabel="Go Back"
          onAction={() => router.back()}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <Stack.Screen
        options={{ title: isEditing ? 'Edit Member' : 'Add Member' }}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Card style={styles.card}>
            <Input
              label="Full Name"
              placeholder="e.g. Aarav Sharma"
              value={name}
              onChangeText={(t) => {
                setName(t);
                if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
              }}
              autoCapitalize="words"
              error={errors.name}
            />

            <Input
              label="Phone Number"
              placeholder="10-digit mobile number"
              value={phone}
              onChangeText={(t) => {
                setPhone(sanitizePhoneInput(t));
                if (errors.phone) {
                  setErrors((p) => ({ ...p, phone: undefined }));
                }
              }}
              keyboardType="phone-pad"
              maxLength={14}
              error={errors.phone}
            />

            <Input
              label="Email"
              placeholder="member@example.com"
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                if (errors.email) {
                  setErrors((p) => ({ ...p, email: undefined }));
                }
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              error={errors.email}
            />

            <Input
              label="Date of Birth (YYYY-MM-DD)"
              placeholder="1998-01-01"
              value={dateOfBirth}
              onChangeText={(t) => {
                setDateOfBirth(t);
                if (errors.dateOfBirth) {
                  setErrors((p) => ({ ...p, dateOfBirth: undefined }));
                }
              }}
              keyboardType="numbers-and-punctuation"
              maxLength={10}
              error={errors.dateOfBirth}
            />

            <Input
              label="Address (Optional)"
              placeholder="Street, area, city"
              value={address}
              onChangeText={(t) => {
                setAddress(t);
                if (errors.address) {
                  setErrors((p) => ({ ...p, address: undefined }));
                }
              }}
              multiline
              error={errors.address}
            />

            {/* Plan Selector */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Membership Plan</Text>
              <View style={styles.planGrid}>
                {PLANS.map((option) => {
                  const selected = plan === option;
                  const price = getPlanPrice(option);
                  return (
                    <Pressable
                      key={option}
                      onPress={() => handlePlanChange(option)}
                      style={[
                        styles.planChip,
                        selected && styles.planChipSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.planText,
                          selected && styles.planTextSelected,
                        ]}
                        numberOfLines={1}
                      >
                        {option}
                      </Text>
                      <Text
                        style={[
                          styles.planPriceText,
                          selected && styles.planPriceTextSelected,
                        ]}
                      >
                        ₹{price.toLocaleString('en-IN')}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Start Date Picker */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Start Date</Text>
              <Pressable
                style={styles.dateButton}
                onPress={() => setShowDatePicker((prev) => !prev)}
              >
                <View style={styles.dateLeft}>
                  <Ionicons
                    name="calendar-outline"
                    size={18}
                    color={colors.accent}
                  />
                  <Text style={styles.dateValue}>
                    {formatDisplayDate(startDate)}
                  </Text>
                </View>
                <Text style={styles.changeText}>Change</Text>
              </Pressable>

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
            </View>

            {/* Read-only Live Expiry Date */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>
                Expiry Date (Auto-calculated)
              </Text>
              <View style={styles.readOnlyField}>
                <Ionicons
                  name="time-outline"
                  size={18}
                  color={colors.muted}
                />
                <Text style={styles.readOnlyText}>
                  {formatDisplayDate(expiryDate)}
                </Text>
                <Text style={styles.readOnlyTag}>Read-only</Text>
              </View>
            </View>

            {isEditing ? (
              <>
                <View style={styles.feeRow}>
                  <Input
                    label="Total Fee (₹)"
                    placeholder="1000"
                    value={totalFee}
                    onChangeText={(t) => {
                      setTotalFee(sanitizeNumericInput(t));
                      if (errors.totalFee) {
                        setErrors((p) => ({ ...p, totalFee: undefined }));
                      }
                    }}
                    editable={ENV.USE_MOCK_API}
                    keyboardType="numeric"
                    containerStyle={styles.feeInput}
                    error={errors.totalFee}
                  />

                  <Input
                    label="Amount Paid (₹)"
                    placeholder="0"
                    value={amountPaid}
                    onChangeText={(t) => {
                      setAmountPaid(sanitizeNumericInput(t));
                      if (errors.amountPaid) {
                        setErrors((p) => ({ ...p, amountPaid: undefined }));
                      }
                    }}
                    editable={ENV.USE_MOCK_API}
                    keyboardType="numeric"
                    containerStyle={styles.feeInput}
                    error={errors.amountPaid}
                  />
                </View>

                <Button
                  title="Update Member"
                  onPress={handleSaveEdit}
                  loading={saving}
                  fullWidth
                />
              </>
            ) : (
              <>
                <Input
                  label="Plan Fee (₹)"
                  placeholder="1000"
                  value={totalFee}
                  onChangeText={(t) => {
                    setTotalFee(sanitizeNumericInput(t));
                    if (errors.totalFee) {
                      setErrors((p) => ({ ...p, totalFee: undefined }));
                    }
                  }}
                  editable={ENV.USE_MOCK_API}
                  keyboardType="numeric"
                  error={errors.totalFee}
                />
                <Text style={styles.stepHint}>
                  Payment (Full, Later, or Manual) happens in the next step.
                </Text>

                <Button
                  title="Continue to Payment →"
                  onPress={handleContinueToPayment}
                  fullWidth
                />
              </>
            )}
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Step 2: Plan Payment Modal */}
      <Modal
        visible={paymentStepVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!saving) setPaymentStepVisible(false);
        }}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <Card variant="elevated" style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.stepPill}>STEP 2 OF 2 · PAYMENT</Text>
              <Text style={typography.heading}>Collect Plan Fee</Text>
              <Text style={styles.modalSubtext}>
                {name.trim() || 'New Member'} · {plan} Plan (Expires{' '}
                {formatDisplayDate(expiryDate)})
              </Text>
            </View>

            <View style={styles.summaryStrip}>
              <View>
                <Text style={styles.summaryStripLabel}>Plan Total</Text>
                <Text style={styles.summaryStripValue}>
                  ₹{parsedPlanTotal.toLocaleString('en-IN')}
                </Text>
              </View>
              <View style={styles.summaryRight}>
                <Text style={styles.summaryStripLabel}>Remaining Due</Text>
                <Text
                  style={[
                    styles.summaryStripValue,
                    {
                      color:
                        liveRemainingDue > 0 ? colors.warning : colors.accent,
                    },
                  ]}
                >
                  ₹{liveRemainingDue.toLocaleString('en-IN')}
                </Text>
              </View>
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
              placeholder="0"
              value={paymentInput}
              onChangeText={(text) => {
                const cleaned = sanitizeNumericInput(text);
                setPaymentInput(cleaned);
                setPaymentOption('manual');
                if (paymentError) setPaymentError(undefined);
              }}
              keyboardType="numeric"
              error={paymentError}
            />

            {parsedPayNow > 0 ? (
              <View>
                <Text style={styles.fieldLabel}>Payment Mode</Text>
                <View style={styles.modeRow}>
                  {PAYMENT_MODES.map((m) => {
                    const active = paymentMode === m;
                    return (
                      <Pressable
                        key={m}
                        onPress={() => setPaymentMode(m)}
                        style={[
                          styles.modeChip,
                          active && styles.modeChipSelected,
                        ]}
                      >
                        <Text
                          style={[
                            styles.modeText,
                            active && styles.modeTextSelected,
                          ]}
                        >
                          {m}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <View style={styles.statusHintBox}>
              <Ionicons
                name={
                  liveRemainingDue === 0
                    ? 'checkmark-circle'
                    : 'alert-circle-outline'
                }
                size={18}
                color={liveRemainingDue === 0 ? colors.accent : colors.warning}
              />
              <Text
                style={[
                  styles.statusHintText,
                  {
                    color:
                      liveRemainingDue === 0 ? colors.accent : colors.warning,
                  },
                ]}
              >
                {liveRemainingDue === 0
                  ? 'Card badge will show: Paid ✓'
                  : `Card badge will show: Pending ₹${liveRemainingDue.toLocaleString('en-IN')}`}
              </Text>
            </View>

            <View style={styles.modalActions}>
              <Button
                title="Back"
                variant="secondary"
                disabled={saving}
                onPress={() => setPaymentStepVisible(false)}
                style={styles.modalBtn}
              />
              <Button
                title="Confirm & Save"
                onPress={handleConfirmCreateMember}
                loading={saving}
                style={styles.modalBtn}
              />
            </View>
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
  flex: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  card: {
    padding: spacing.lg,
  },
  fieldGroup: {
    marginBottom: spacing.lg,
  },
  fieldLabel: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: spacing.xs + 2,
  },
  planGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  planChip: {
    width: '48.5%',
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    gap: 2,
  },
  planChipSelected: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  planText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  planTextSelected: {
    color: colors.accentText,
  },
  planPriceText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  planPriceTextSelected: {
    color: colors.accentText,
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 48,
  },
  dateLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dateValue: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '500',
  },
  changeText: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: '700',
  },
  pickerContainer: {
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  webDateRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  readOnlyField: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 48,
    gap: spacing.sm,
    opacity: 0.85,
  },
  readOnlyText: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  readOnlyTag: {
    ...typography.small,
    color: colors.muted,
  },
  feeRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  feeInput: {
    flex: 1,
  },
  stepHint: {
    ...typography.small,
    color: colors.muted,
    marginTop: -spacing.sm,
    marginBottom: spacing.md,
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
  modalHeader: {
    gap: 4,
  },
  stepPill: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  modalSubtext: {
    ...typography.caption,
  },
  summaryStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.background,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryStripLabel: {
    ...typography.small,
    color: colors.muted,
  },
  summaryStripValue: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
    marginTop: 2,
  },
  summaryRight: {
    alignItems: 'flex-end',
  },
  optionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  optionChip: {
    flex: 1,
    paddingVertical: spacing.sm,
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
  statusHintBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: colors.background,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statusHintText: {
    fontSize: 12,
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
