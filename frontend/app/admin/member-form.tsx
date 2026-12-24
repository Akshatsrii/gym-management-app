import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, {
  DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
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
import { Member, MembershipPlan } from '../../data/types';
import { colors, radius, spacing, typography } from '../../theme';
import {
  computeExpiryDate,
  formatDisplayDate,
  parseISODate,
  toISODate,
} from '../../utils/date';
import { PLAN_DEFAULT_FEE } from '../../utils/member';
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

const PLANS: MembershipPlan[] = ['Monthly', 'Quarterly', 'Yearly'];

interface FormErrors {
  name?: string;
  phone?: string;
  email?: string;
  address?: string;
  totalFee?: string;
  amountPaid?: string;
}

export default function MemberFormScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { members, addMember, updateMember, getMemberById } = useMembers();

  const existingMember = id ? getMemberById(id) : undefined;
  const isEditing = Boolean(existingMember);

  const [name, setName] = useState(existingMember?.name ?? '');
  const [phone, setPhone] = useState(
    existingMember ? existingMember.phone.replace(/\D/g, '').slice(-10) : ''
  );
  const [email, setEmail] = useState(existingMember?.email ?? '');
  const [address, setAddress] = useState(existingMember?.address ?? '');
  const [plan, setPlan] = useState<MembershipPlan>(
    existingMember?.plan ?? 'Monthly'
  );
  const [startDate, setStartDate] = useState<string>(
    existingMember?.startDate ?? toISODate(new Date())
  );
  const [totalFee, setTotalFee] = useState<string>(
    existingMember
      ? String(existingMember.totalFee)
      : String(PLAN_DEFAULT_FEE.Monthly)
  );
  const [amountPaid, setAmountPaid] = useState<string>(
    existingMember ? String(existingMember.amountPaid) : ''
  );
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});

  useEffect(() => {
    if (existingMember) {
      setName(existingMember.name);
      setPhone(existingMember.phone.replace(/\D/g, '').slice(-10));
      setEmail(existingMember.email);
      setAddress(existingMember.address);
      setPlan(existingMember.plan);
      setStartDate(existingMember.startDate.slice(0, 10));
      setTotalFee(String(existingMember.totalFee));
      setAmountPaid(String(existingMember.amountPaid));
      setErrors({});
    }
  }, [existingMember?.id]);

  // Live read-only expiry calculation
  const expiryDate = useMemo(
    () => computeExpiryDate(startDate, plan),
    [startDate, plan]
  );

  const handlePlanChange = (nextPlan: MembershipPlan) => {
    setPlan(nextPlan);
    if (!isEditing) {
      setTotalFee(String(PLAN_DEFAULT_FEE[nextPlan]));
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

  const validate = (): boolean => {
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

    if (!address.trim()) {
      nextErrors.address = 'Address is required';
    }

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

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;

    setSaving(true);
    try {
      const parsedTotal = Number(totalFee);
      const parsedPaid = amountPaid.trim() === '' ? 0 : Number(amountPaid);

      if (isEditing && existingMember) {
        const updatedPayload: Member = {
          ...existingMember,
          name: name.trim(),
          phone: `+91 ${normalizePhone(phone)}`,
          email: normalizeEmail(email),
          address: address.trim(),
          plan,
          totalFee: parsedTotal,
          amountPaid: parsedPaid,
          startDate,
          expiryDate,
        };
        await updateMember(updatedPayload);
      } else {
        await addMember({
          name: name.trim(),
          phone: `+91 ${normalizePhone(phone)}`,
          email: normalizeEmail(email),
          address: address.trim(),
          plan,
          totalFee: parsedTotal,
          amountPaid: parsedPaid,
          startDate,
          expiryDate,
        });
      }

      Alert.alert(
        'Success',
        isEditing
          ? `${name.trim()}'s details have been updated.`
          : `${name.trim()} has been added.`,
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
              label="Address"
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
              <View style={styles.planRow}>
                {PLANS.map((option) => {
                  const selected = plan === option;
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
                      >
                        {option}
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
                placeholder="1500"
                value={totalFee}
                onChangeText={(t) => {
                  setTotalFee(sanitizeNumericInput(t));
                  if (errors.totalFee) {
                    setErrors((p) => ({ ...p, totalFee: undefined }));
                  }
                }}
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
                keyboardType="numeric"
                containerStyle={styles.feeInput}
                error={errors.amountPaid}
              />
            </View>

            <Button
              title={isEditing ? 'Update Member' : 'Save Member'}
              onPress={handleSave}
              loading={saving}
              fullWidth
            />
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
  planRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  planChip: {
    flex: 1,
    paddingVertical: spacing.md - 2,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  planChipSelected: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  planText: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '700',
  },
  planTextSelected: {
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
});
