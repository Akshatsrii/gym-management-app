import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, {
  DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { Href, Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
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
import { Button, Card, EmptyState, Input } from '../../components';
import { useMembers } from '../../context/MemberContext';
import { getDefaultPlanFee, PLAN_CATALOG } from '../../data/plans';
import { Member, MembershipPlan } from '../../data/types';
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
  const { members, plans, updateMember, getMemberById } = useMembers();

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
  const [showDobPicker, setShowDobPicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});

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

  const expiryDate = useMemo(
    () => computeExpiryDate(startDate, plan),
    [startDate, plan]
  );

  const computedAge = useMemo(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth.trim())) return null;
    const dob = parseISODate(dateOfBirth);
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const m = today.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
      age -= 1;
    }
    return age >= 0 && age <= 120 ? age : null;
  }, [dateOfBirth]);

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

  const handleDobChange = (
    event: DateTimePickerEvent,
    selectedDate?: Date
  ) => {
    if (Platform.OS === 'android') {
      setShowDobPicker(false);
    }
    if (event.type === 'dismissed' || !selectedDate) return;
    setDateOfBirth(toISODate(selectedDate));
    if (errors.dateOfBirth) {
      setErrors((p) => ({ ...p, dateOfBirth: undefined }));
    }
  };

  const shiftStartDate = (days: number) => {
    const current = parseISODate(startDate);
    current.setDate(current.getDate() + days);
    setStartDate(toISODate(current));
  };

  const validateDetails = (checkFees: boolean): boolean => {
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

    if (checkFees) {
      const parsedTotal = Number(totalFee);
      if (!totalFee.trim() || Number.isNaN(parsedTotal) || parsedTotal <= 0) {
        nextErrors.totalFee = 'Enter a valid total fee (> 0)';
      }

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

  const handleGoBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/admin');
  };

  const handleNextToSubscription = () => {
    if (!validateDetails(false)) return;
    router.push({
      pathname: '/admin/member-subscription',
      params: {
        name: name.trim(),
        phone: `+91 ${normalizePhone(phone)}`,
        email: normalizeEmail(email),
        dateOfBirth: dateOfBirth.trim(),
        address: address.trim(),
      },
    } as unknown as Href);
  };

  const handleSaveEdit = async () => {
    if (!validateDetails(true) || !isEditing || !existingMember) return;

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
        'Updated',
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
        options={{
          title: isEditing ? 'Edit Member' : 'Add Member (1/2)',
        }}
      />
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
          <View style={styles.topRow}>
            <Pressable
              onPress={handleGoBack}
              style={({ pressed }) => [
                styles.backBtn,
                pressed && { opacity: 0.78 },
              ]}
            >
              <Ionicons name="arrow-back" size={16} color={colors.text} />
              <Text style={styles.backBtnText}>Back</Text>
            </Pressable>

            {!isEditing ? (
              <View style={styles.stepBar}>
                <View style={[styles.stepPill, styles.stepActive]}>
                  <Text style={styles.stepActiveText}>1. Details</Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={14}
                  color={colors.muted}
                />
                <View style={[styles.stepPill, styles.stepPending]}>
                  <Text style={styles.stepPendingText}>2. Plan &amp; Pay</Text>
                </View>
              </View>
            ) : null}
          </View>

          <Card style={styles.card}>
            {!isEditing ? (
              <Text style={styles.sectionTitle}>Personal Details</Text>
            ) : null}

            <Input
              label="Full Name"
              placeholder="e.g. Rohan Sharma"
              value={name}
              onChangeText={(t) => {
                setName(t);
                if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
              }}
              error={errors.name}
            />

            <Input
              label="Phone Number (10 digits)"
              placeholder="9876543210"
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

            <View style={styles.fieldGroup}>
              <View style={styles.dobLabelRow}>
                <Text style={styles.fieldLabel}>Date of Birth</Text>
                {computedAge !== null ? (
                  <View style={styles.ageBadge}>
                    <Text style={styles.ageBadgeText}>
                      Age: {computedAge} yrs
                    </Text>
                  </View>
                ) : null}
              </View>

              {Platform.OS === 'web' ? (
                <View style={styles.webDateInputWrap}>
                  {React.createElement('input', {
                    type: 'date',
                    value: dateOfBirth,
                    max: toISODate(new Date()),
                    onChange: (e: { target?: { value?: string } }) => {
                      const next = e.target?.value;
                      if (next) {
                        setDateOfBirth(next);
                        if (errors.dateOfBirth) {
                          setErrors((p) => ({ ...p, dateOfBirth: undefined }));
                        }
                      }
                    },
                    style: {
                      width: '100%',
                      backgroundColor: colors.background,
                      color: colors.text,
                      borderWidth: 1,
                      borderStyle: 'solid',
                      borderColor: errors.dateOfBirth
                        ? colors.danger
                        : colors.border,
                      borderRadius: radius.md,
                      padding: '12px 14px',
                      fontSize: 15,
                      colorScheme: 'dark',
                      outline: 'none',
                      boxSizing: 'border-box',
                    },
                  })}
                </View>
              ) : (
                <>
                  <Pressable
                    style={[
                      styles.dateButton,
                      errors.dateOfBirth && styles.dateButtonError,
                    ]}
                    onPress={() => setShowDobPicker((prev) => !prev)}
                  >
                    <View style={styles.dateLeft}>
                      <Ionicons
                        name="calendar-outline"
                        size={18}
                        color={colors.accent}
                      />
                      <Text style={styles.dateValue}>
                        {formatDisplayDate(dateOfBirth)}
                      </Text>
                    </View>
                    <Text style={styles.changeText}>Select</Text>
                  </Pressable>

                  {showDobPicker ? (
                    <View style={styles.pickerContainer}>
                      <DateTimePicker
                        value={parseISODate(dateOfBirth)}
                        mode="date"
                        maximumDate={new Date()}
                        display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                        themeVariant="dark"
                        onChange={handleDobChange}
                      />
                      {Platform.OS === 'ios' ? (
                        <Button
                          title="Done"
                          size="sm"
                          variant="secondary"
                          onPress={() => setShowDobPicker(false)}
                        />
                      ) : null}
                    </View>
                  ) : null}
                </>
              )}

              {errors.dateOfBirth ? (
                <Text style={styles.errorText}>{errors.dateOfBirth}</Text>
              ) : null}
            </View>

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

            {isEditing ? (
              <>
                {/* Plan Selector when editing */}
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

                <View style={styles.bottomActions}>
                  <Button
                    title="← Back"
                    variant="secondary"
                    disabled={saving}
                    onPress={handleGoBack}
                    style={styles.backActionBtn}
                  />
                  <Button
                    title="Update Member"
                    onPress={handleSaveEdit}
                    loading={saving}
                    style={styles.nextActionBtn}
                  />
                </View>
              </>
            ) : (
              <View style={styles.bottomActions}>
                <Button
                  title="← Back"
                  variant="secondary"
                  onPress={handleGoBack}
                  style={styles.backActionBtn}
                />
                <Button
                  title="Save Details & Next →"
                  onPress={handleNextToSubscription}
                  style={styles.nextActionBtn}
                />
              </View>
            )}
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
    paddingVertical: 5,
    paddingHorizontal: spacing.md - 2,
    borderRadius: radius.full,
    borderWidth: 1,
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
  stepPending: {
    backgroundColor: colors.card,
    borderColor: colors.border,
  },
  stepPendingText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  card: {
    padding: spacing.lg,
  },
  sectionTitle: {
    ...typography.subheading,
    fontSize: 15,
    marginBottom: spacing.md,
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
  dobLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs + 2,
  },
  ageBadge: {
    paddingVertical: 2,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radius.full,
    backgroundColor: colors.accentMuted,
    borderWidth: 1,
    borderColor: 'rgba(198, 244, 50, 0.35)',
  },
  ageBadgeText: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: '700',
  },
  webDateInputWrap: {
    width: '100%',
  },
  dateButtonError: {
    borderColor: colors.danger,
  },
  errorText: {
    color: colors.danger,
    fontSize: 12,
    fontWeight: '500',
    marginTop: spacing.xs,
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
  nextActionBtn: {
    flex: 1.65,
  },
});
