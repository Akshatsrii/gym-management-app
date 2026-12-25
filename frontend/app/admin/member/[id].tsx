import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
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
import {
  Badge,
  BrandIcon,
  Button,
  Card,
  EmptyState,
  Input,
  PaymentModeSelector,
} from '../../../components';
import { useMembers } from '../../../context/MemberContext';
import { getDefaultPlanFee, PLAN_CATALOG } from '../../../data/plans';
import { MembershipPlan, PaymentMode } from '../../../data/types';
import { colors, radius, spacing, typography } from '../../../theme';
import {
  computeExpiryDate,
  formatDisplayDate,
  getDaysRemaining,
  getMembershipStatus,
  toISODate,
} from '../../../utils/date';
import {
  getMemberPaymentBreakdown,
  getPendingAmount,
} from '../../../utils/member';
import {
  buildCompleteSummaryMessage,
  buildDietPlanMessage,
  buildSubscriptionDetailsMessage,
  hasDietContent,
  sendEmailMessage,
  sendWhatsAppMessage,
} from '../../../utils/messaging';
import { sanitizeNumericInput } from '../../../utils/validation';

const PLANS: MembershipPlan[] = PLAN_CATALOG.map((p) => p.name);

export default function MemberDetailScreen() {
  const router = useRouter();
  const { id, newlyAdded } = useLocalSearchParams<{
    id: string;
    newlyAdded?: string;
  }>();
  const {
    plans,
    getMemberById,
    getPaymentsForMember,
    renewMember,
    deleteMember,
  } = useMembers();

  const getPlanFee = (planName: MembershipPlan): number =>
    plans.find((p) => p.name === planName)?.price ??
    getDefaultPlanFee(planName);

  const member = id ? getMemberById(id) : undefined;
  const paymentHistory = member ? getPaymentsForMember(member.id) : [];
  const [renewVisible, setRenewVisible] = useState(false);
  const [renewPlan, setRenewPlan] = useState<MembershipPlan>(
    member?.plan ?? '1 Month'
  );
  const [renewPayInput, setRenewPayInput] = useState('');
  const [renewPayMode, setRenewPayMode] = useState<PaymentMode>('UPI');
  const [renewPayError, setRenewPayError] = useState<string | undefined>();
  const [renewing, setRenewing] = useState(false);

  if (!member) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <Stack.Screen options={{ title: 'Member Details' }} />
        <EmptyState
          title="Member not found"
          description="This member record may have been deleted."
          actionLabel="Back to Dashboard"
          onAction={() => router.back()}
        />
      </SafeAreaView>
    );
  }

  const status = getMembershipStatus(member.expiryDate);
  const daysLeft = getDaysRemaining(member.expiryDate);
  const pending = getPendingAmount(member);
  const { upiPaid, cashPaid } = getMemberPaymentBreakdown(
    member.id,
    paymentHistory
  );

  const badgeProps =
    status === 'expired'
      ? { label: 'Expired', variant: 'danger' as const }
      : status === 'expiring'
        ? { label: `Expiring in ${daysLeft}d`, variant: 'warning' as const }
        : { label: 'Active', variant: 'accent' as const };

  const handleOpenRenew = () => {
    const defaultPlan = member.plan;
    setRenewPlan(defaultPlan);
    setRenewPayInput(String(getPlanFee(defaultPlan)));
    setRenewPayMode('UPI');
    setRenewPayError(undefined);
    setRenewVisible(true);
  };

  const handleSelectRenewPlan = (option: MembershipPlan) => {
    setRenewPlan(option);
    setRenewPayInput(String(getPlanFee(option)));
    setRenewPayError(undefined);
  };

  const handleConfirmRenew = async () => {
    const nextFee = getPlanFee(renewPlan);
    const parsedPaid =
      renewPayInput.trim() === '' ? 0 : Number(renewPayInput);

    if (Number.isNaN(parsedPaid) || parsedPaid < 0) {
      setRenewPayError('Enter a valid amount (0 or more)');
      return;
    }
    if (parsedPaid > nextFee) {
      setRenewPayError(
        `Amount cannot exceed plan fee (₹${nextFee.toLocaleString('en-IN')})`
      );
      return;
    }

    setRenewing(true);
    try {
      const todayISO = toISODate(new Date());
      const nextStartDate =
        daysLeft > 0 ? member.expiryDate : todayISO;
      const nextExpiryDate = computeExpiryDate(nextStartDate, renewPlan);

      await renewMember(member.id, {
        plan: renewPlan,
        startDate: nextStartDate,
        expiryDate: nextExpiryDate,
        totalFee: nextFee,
        amountPaid: parsedPaid,
        mode: renewPayMode,
      });

      setRenewVisible(false);
      const remaining = Math.max(0, nextFee - parsedPaid);
      Alert.alert(
        'Membership Renewed',
        remaining === 0
          ? `${member.name}'s ${renewPlan} plan is valid until ${formatDisplayDate(nextExpiryDate)} (Paid in full).`
          : `${member.name}'s ${renewPlan} plan is valid until ${formatDisplayDate(nextExpiryDate)}.\nRemaining due: ₹${remaining.toLocaleString('en-IN')}.`
      );
    } catch (error) {
      Alert.alert(
        'Renewal Failed',
        error instanceof Error ? error.message : 'Unable to renew membership.'
      );
    } finally {
      setRenewing(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Member',
      `Are you sure you want to remove ${member.name}? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteMember(member.id);
              router.back();
            } catch (error) {
              Alert.alert(
                'Delete Failed',
                error instanceof Error
                  ? error.message
                  : 'Unable to delete member.'
              );
            }
          },
        },
      ]
    );
  };

  const renewBaseDate = daysLeft > 0 ? member.expiryDate : toISODate(new Date());
  const previewRenewExpiry = computeExpiryDate(renewBaseDate, renewPlan);
  const dietAssigned = hasDietContent(member.dietPlan);

  const daysLeftText =
    daysLeft < 0
      ? `Expired ${Math.abs(daysLeft)}d ago`
      : daysLeft === 0
        ? 'Expires today'
        : `${daysLeft} days left`;

  const handleShareSubscriptionWhatsApp = () =>
    sendWhatsAppMessage(
      member.phone,
      member.name,
      buildSubscriptionDetailsMessage(member)
    );

  const handleShareSubscriptionEmail = () =>
    sendEmailMessage(
      member.email,
      member.name,
      `Subscription Details - Lean & Fit Gym (${member.name})`,
      buildSubscriptionDetailsMessage(member)
    );

  const handleShareDietWhatsApp = () => {
    if (!dietAssigned) {
      Alert.alert(
        'No Diet Plan Yet',
        `Assign a diet plan to ${member.name} first before sending it on WhatsApp.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Assign Diet Plan',
            onPress: () =>
              router.push({
                pathname: '/admin/diet-plans',
                params: { memberId: member.id },
              }),
          },
        ]
      );
      return;
    }
    return sendWhatsAppMessage(
      member.phone,
      member.name,
      buildDietPlanMessage(member.name, member.plan, member.dietPlan)
    );
  };

  const handleShareDietEmail = () => {
    if (!dietAssigned) {
      Alert.alert(
        'No Diet Plan Yet',
        `Assign a diet plan to ${member.name} first before sending it on Gmail.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Assign Diet Plan',
            onPress: () =>
              router.push({
                pathname: '/admin/diet-plans',
                params: { memberId: member.id },
              }),
          },
        ]
      );
      return;
    }
    return sendEmailMessage(
      member.email,
      member.name,
      `Your Diet Plan - Lean & Fit Gym (${member.name})`,
      buildDietPlanMessage(member.name, member.plan, member.dietPlan)
    );
  };

  const handleShareCompleteWhatsApp = () =>
    sendWhatsAppMessage(
      member.phone,
      member.name,
      buildCompleteSummaryMessage(member)
    );

  const handleShareCompleteEmail = () =>
    sendEmailMessage(
      member.email,
      member.name,
      `Complete Gym Plan & Diet - Lean & Fit Gym (${member.name})`,
      buildCompleteSummaryMessage(member)
    );

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <Stack.Screen options={{ title: member.name }} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {newlyAdded === '1' ? (
          <View style={styles.newlyAddedBanner}>
            <Ionicons
              name="checkmark-circle"
              size={20}
              color={colors.accent}
            />
            <Text style={styles.newlyAddedText}>
              Member &amp; payment saved! You can assign or send their Diet Plan on
              WhatsApp &amp; Gmail below.
            </Text>
          </View>
        ) : null}

        {/* Profile Header */}
        <Card style={styles.card}>
          <View style={styles.headerRow}>
            <View style={styles.identity}>
              <Text style={typography.heading}>{member.name}</Text>
              <Text style={styles.planSubtitle}>{member.plan} Plan</Text>
            </View>
            <Badge
              label={badgeProps.label}
              variant={badgeProps.variant}
              showDot
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.infoRow}>
            <Ionicons name="call-outline" size={16} color={colors.muted} />
            <Text style={styles.infoText}>{member.phone}</Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="mail-outline" size={16} color={colors.muted} />
            <Text style={styles.infoText}>{member.email}</Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="location-outline" size={16} color={colors.muted} />
            <Text style={styles.infoText}>
              {member.address.trim() || 'No address added'}
            </Text>
          </View>
        </Card>

        {/* Membership & Payment Summary */}
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Membership & Fees</Text>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Start Date</Text>
            <Text style={styles.detailValue}>
              {formatDisplayDate(member.startDate)}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Expiry Date</Text>
            <Text style={styles.detailValue}>
              {formatDisplayDate(member.expiryDate)}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Days Remaining</Text>
            <Text
              style={[
                styles.detailValue,
                {
                  color:
                    daysLeft < 0
                      ? colors.danger
                      : daysLeft <= 7
                        ? colors.warning
                        : colors.accent,
                },
              ]}
            >
              {daysLeftText}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Total Fee</Text>
            <Text style={styles.detailValue}>
              ₹{member.totalFee.toLocaleString('en-IN')}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Amount Paid</Text>
            <Text style={[styles.detailValue, { color: colors.accent }]}>
              ₹{member.amountPaid.toLocaleString('en-IN')}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Paid via UPI (Online)</Text>
            <Text
              style={[
                styles.detailValue,
                { color: upiPaid > 0 ? colors.accent : colors.muted },
              ]}
            >
              ₹{upiPaid.toLocaleString('en-IN')}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Paid via Cash</Text>
            <Text
              style={[
                styles.detailValue,
                { color: cashPaid > 0 ? colors.text : colors.muted },
              ]}
            >
              ₹{cashPaid.toLocaleString('en-IN')}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Pending Balance</Text>
            <Text
              style={[
                styles.detailValue,
                { color: pending > 0 ? colors.warning : colors.accent },
              ]}
            >
              {pending > 0 ? `₹${pending.toLocaleString('en-IN')}` : '₹0 (Paid)'}
            </Text>
          </View>

          <View style={styles.shareDivider} />

          <Text style={styles.shareLabel}>Share Subscription Plan Details</Text>
          <View style={styles.shareRow}>
            <Button
              title="WhatsApp"
              size="sm"
              variant="secondary"
              leftIcon={<BrandIcon brand="whatsapp" size={18} />}
              onPress={handleShareSubscriptionWhatsApp}
              style={styles.shareBtn}
            />
            <Button
              title="Gmail"
              size="sm"
              variant="secondary"
              leftIcon={<BrandIcon brand="gmail" size={18} />}
              onPress={handleShareSubscriptionEmail}
              style={styles.shareBtn}
            />
          </View>
        </Card>

        {/* Diet Plan & Sharing */}
        <Card style={styles.card}>
          <View style={styles.headerRow}>
            <Text style={styles.sectionTitle}>Diet Plan</Text>
            <Badge
              label={dietAssigned ? 'Assigned' : 'Not Assigned'}
              variant={dietAssigned ? 'accent' : 'muted'}
            />
          </View>

          {dietAssigned ? (
            <View style={styles.dietList}>
              <View style={styles.dietRow}>
                <Text style={styles.dietMealLabel}>Breakfast</Text>
                <Text style={styles.dietMealText}>
                  {member.dietPlan.breakfast || '—'}
                </Text>
              </View>
              <View style={styles.dietRow}>
                <Text style={styles.dietMealLabel}>Lunch</Text>
                <Text style={styles.dietMealText}>
                  {member.dietPlan.lunch || '—'}
                </Text>
              </View>
              <View style={styles.dietRow}>
                <Text style={styles.dietMealLabel}>Snack</Text>
                <Text style={styles.dietMealText}>
                  {member.dietPlan.snack || '—'}
                </Text>
              </View>
              <View style={styles.dietRow}>
                <Text style={styles.dietMealLabel}>Dinner</Text>
                <Text style={styles.dietMealText}>
                  {member.dietPlan.dinner || '—'}
                </Text>
              </View>
              {member.dietPlan.notes ? (
                <View style={styles.dietRow}>
                  <Text style={styles.dietMealLabel}>Notes</Text>
                  <Text style={styles.dietMealText}>
                    {member.dietPlan.notes}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : (
            <Text style={styles.detailLabel}>
              No diet plan assigned yet. Create one to share with {member.name}.
            </Text>
          )}

          <Button
            title={dietAssigned ? 'Edit Diet Plan' : 'Assign Diet Plan'}
            size="sm"
            variant="primary"
            onPress={() =>
              router.push({
                pathname: '/admin/diet-plans',
                params: { memberId: member.id },
              })
            }
            fullWidth
          />

          <View style={styles.shareDivider} />
          <Text style={styles.shareLabel}>Send Diet Plan via</Text>
          <View style={styles.shareRow}>
            <Button
              title="WhatsApp"
              size="sm"
              variant="secondary"
              leftIcon={<BrandIcon brand="whatsapp" size={18} />}
              onPress={handleShareDietWhatsApp}
              style={styles.shareBtn}
            />
            <Button
              title="Gmail"
              size="sm"
              variant="secondary"
              leftIcon={<BrandIcon brand="gmail" size={18} />}
              onPress={handleShareDietEmail}
              style={styles.shareBtn}
            />
          </View>
        </Card>

        {/* Payment History */}
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Payment History</Text>
          {paymentHistory.length === 0 ? (
            <Text style={styles.detailLabel}>No payments recorded yet.</Text>
          ) : (
            paymentHistory.map((payment) => (
              <View key={payment.id} style={styles.historyRow}>
                <View>
                  <Text style={styles.detailValue}>
                    +₹{payment.amount.toLocaleString('en-IN')}
                  </Text>
                  <Text style={styles.detailLabel}>
                    {formatDisplayDate(payment.date)}
                  </Text>
                </View>
                <Badge
                  label={payment.mode}
                  variant={payment.mode === 'UPI' ? 'accent' : 'muted'}
                />
              </View>
            ))
          )}
        </Card>

        {/* Quick Share Full Summary */}
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Send Complete Plan & Diet</Text>
          <Text style={styles.detailLabel}>
            Send subscription details and diet plan together in one message.
          </Text>
          <View style={styles.shareRow}>
            <Button
              title="WhatsApp All"
              size="sm"
              variant="secondary"
              leftIcon={<BrandIcon brand="whatsapp" size={18} />}
              onPress={handleShareCompleteWhatsApp}
              style={styles.shareBtn}
            />
            <Button
              title="Gmail All"
              size="sm"
              variant="secondary"
              leftIcon={<BrandIcon brand="gmail" size={18} />}
              onPress={handleShareCompleteEmail}
              style={styles.shareBtn}
            />
          </View>
        </Card>

        {/* Actions */}
        <View style={styles.actions}>
          <Button
            title="Edit Member"
            variant="secondary"
            onPress={() =>
              router.push({
                pathname: '/admin/member-form',
                params: { id: member.id },
              })
            }
            fullWidth
          />
          <Button
            title="Renew Membership"
            variant="primary"
            onPress={handleOpenRenew}
            fullWidth
          />
          <Button
            title="Delete Member"
            variant="danger"
            onPress={handleDelete}
            fullWidth
          />
        </View>
      </ScrollView>

      {/* Renew Modal */}
      <Modal
        visible={renewVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!renewing) setRenewVisible(false);
        }}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            contentContainerStyle={styles.modalScrollContent}
            keyboardShouldPersistTaps="handled"
          >
            <Card variant="elevated" style={styles.modalCard}>
              <Text style={typography.heading}>Renew Membership</Text>
              <Text style={styles.modalSubtext}>
                Select a plan to renew {member.name} from{' '}
                {formatDisplayDate(renewBaseDate)}.
              </Text>

              <View style={styles.planGrid}>
                {PLANS.map((option) => {
                  const selected = renewPlan === option;
                  return (
                    <Pressable
                      key={option}
                      onPress={() => handleSelectRenewPlan(option)}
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
                          styles.planFee,
                          selected && styles.planTextSelected,
                        ]}
                      >
                        ₹{getPlanFee(option).toLocaleString('en-IN')}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.presetRow}>
                <Pressable
                  onPress={() => {
                    setRenewPayInput(String(getPlanFee(renewPlan)));
                    setRenewPayError(undefined);
                  }}
                  style={[
                    styles.presetChip,
                    (Number(renewPayInput) || 0) === getPlanFee(renewPlan) &&
                      styles.presetChipSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.presetText,
                      (Number(renewPayInput) || 0) === getPlanFee(renewPlan) &&
                        styles.presetTextSelected,
                    ]}
                  >
                    Pay Full
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setRenewPayInput('0');
                    setRenewPayError(undefined);
                  }}
                  style={[
                    styles.presetChip,
                    renewPayInput.trim() === '0' && styles.presetChipSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.presetText,
                      renewPayInput.trim() === '0' && styles.presetTextSelected,
                    ]}
                  >
                    Pay Later (₹0)
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setRenewPayInput('');
                    setRenewPayError(undefined);
                  }}
                  style={[
                    styles.presetChip,
                    renewPayInput.trim() !== '0' &&
                      (Number(renewPayInput) || 0) !== getPlanFee(renewPlan) &&
                      styles.presetChipSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.presetText,
                      renewPayInput.trim() !== '0' &&
                        (Number(renewPayInput) || 0) !==
                          getPlanFee(renewPlan) &&
                        styles.presetTextSelected,
                    ]}
                  >
                    Manual
                  </Text>
                </Pressable>
              </View>

              <Input
                label="Amount Paying Now (₹)"
                placeholder="0"
                value={renewPayInput}
                onChangeText={(text) => {
                  setRenewPayInput(sanitizeNumericInput(text));
                  if (renewPayError) setRenewPayError(undefined);
                }}
                keyboardType="numeric"
                error={renewPayError}
              />

              <PaymentModeSelector
                value={renewPayMode}
                onChange={setRenewPayMode}
                label="Paid Via (UPI Online / Cash)"
                disabled={renewPayInput.trim() === '0'}
              />

              <View style={styles.previewBox}>
                <View>
                  <Text style={styles.detailLabel}>New Expiry Date</Text>
                  <Text style={[styles.detailValue, { color: colors.accent }]}>
                    {formatDisplayDate(previewRenewExpiry)}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.detailLabel}>Remaining Due</Text>
                  <Text
                    style={[
                      styles.detailValue,
                      {
                        color:
                          Math.max(
                            0,
                            getPlanFee(renewPlan) -
                              (Number(renewPayInput) || 0)
                          ) > 0
                            ? colors.warning
                            : colors.accent,
                      },
                    ]}
                  >
                    ₹
                    {Math.max(
                      0,
                      getPlanFee(renewPlan) - (Number(renewPayInput) || 0)
                    ).toLocaleString('en-IN')}
                  </Text>
                </View>
              </View>

              <View style={styles.modalActions}>
                <Button
                  title="Cancel"
                  variant="secondary"
                  disabled={renewing}
                  onPress={() => setRenewVisible(false)}
                  style={styles.modalBtn}
                />
                <Button
                  title="Confirm Renew"
                  onPress={handleConfirmRenew}
                  loading={renewing}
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
  scrollContent: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  newlyAddedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.accentMuted,
    borderWidth: 1,
    borderColor: 'rgba(198, 244, 50, 0.38)',
    borderRadius: radius.md,
    padding: spacing.md,
  },
  newlyAddedText: {
    flex: 1,
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  card: {
    gap: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  identity: {
    flex: 1,
  },
  planSubtitle: {
    ...typography.caption,
    color: colors.accent,
    marginTop: spacing.xs,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  infoText: {
    ...typography.body,
    fontSize: 14,
    flex: 1,
  },
  sectionTitle: {
    ...typography.subheading,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailLabel: {
    ...typography.caption,
  },
  detailValue: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  actions: {
    gap: spacing.md,
  },
  shareDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginTop: spacing.xs,
  },
  shareLabel: {
    ...typography.caption,
  },
  shareRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  shareBtn: {
    flex: 1,
  },
  dietList: {
    gap: spacing.sm,
  },
  dietRow: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 2,
  },
  dietMealLabel: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  dietMealText: {
    ...typography.body,
    fontSize: 14,
    lineHeight: 20,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
  },
  modalScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    gap: spacing.md,
  },
  modalSubtext: {
    ...typography.caption,
    lineHeight: 20,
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
  planFee: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  planTextSelected: {
    color: colors.accentText,
  },
  presetRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  presetChip: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  presetChipSelected: {
    backgroundColor: colors.accentMuted,
    borderColor: colors.accent,
  },
  presetText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  presetTextSelected: {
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
  previewBox: {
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
