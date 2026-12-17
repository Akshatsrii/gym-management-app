import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Button, Card, EmptyState } from '../../components';
import { useAuth } from '../../context/AuthContext';
import { useMembers } from '../../context/MemberContext';
import { Member } from '../../data/types';
import { colors, radius, spacing, typography } from '../../theme';
import {
  formatDisplayDate,
  getDaysRemaining,
  getMembershipStatus,
} from '../../utils/date';
import { getPendingAmount } from '../../utils/member';
import { normalizeEmail } from '../../utils/validation';

function hasDietPlan(member?: Member): boolean {
  if (!member) return false;
  const { breakfast, lunch, snack, dinner, notes } = member.dietPlan;
  return Boolean(
    breakfast.trim() ||
      lunch.trim() ||
      snack.trim() ||
      dinner.trim() ||
      notes.trim()
  );
}

export default function MemberHomeScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { members, getMemberById } = useMembers();

  const linkedMember =
    (user?.memberId ? getMemberById(user.memberId) : undefined) ??
    members.find(
      (m) => normalizeEmail(m.email) === normalizeEmail(user?.email ?? '')
    );
  const status = linkedMember
    ? getMembershipStatus(linkedMember.expiryDate)
    : undefined;
  const daysLeft = linkedMember
    ? getDaysRemaining(linkedMember.expiryDate)
    : 0;
  const pending = linkedMember ? getPendingAmount(linkedMember) : 0;
  const dietExists = hasDietPlan(linkedMember);

  const daysLeftLabel = !linkedMember
    ? '—'
    : daysLeft < 0
      ? `Expired ${Math.abs(daysLeft)}d ago`
      : daysLeft === 0
        ? 'Expires today'
        : `${daysLeft} days left`;

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <Stack.Screen
        options={{
          title: 'Member Portal',
          headerRight: () => (
            <Pressable
              onPress={() => router.push('/member/profile')}
              hitSlop={8}
              accessibilityLabel="Member Profile"
            >
              <Ionicons
                name="person-circle-outline"
                size={26}
                color={colors.accent}
              />
            </Pressable>
          ),
        }}
      />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Member Identity */}
        <Card style={styles.card}>
          <View style={styles.headerRow}>
            <View style={styles.identity}>
              <Text style={typography.heading}>
                Hi, {user?.name ?? 'Member'}
              </Text>
              <Text style={styles.subtext}>{user?.email}</Text>
              <Text style={styles.subtext}>{user?.phone}</Text>
            </View>
            <Badge label="Member" variant="accent" showDot />
          </View>
        </Card>

        {/* Membership Summary (Read-only) */}
        {linkedMember ? (
          <Card style={styles.card}>
            <View style={styles.headerRow}>
              <Text style={typography.subheading}>
                {linkedMember.plan} Membership
              </Text>
              <Badge
                label={
                  status === 'expired'
                    ? 'Expired'
                    : status === 'expiring'
                      ? 'Expiring Soon'
                      : 'Active'
                }
                variant={
                  status === 'expired'
                    ? 'danger'
                    : status === 'expiring'
                      ? 'warning'
                      : 'accent'
                }
                showDot
              />
            </View>

            <View style={styles.divider} />

            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Expiry Date</Text>
              <Text style={styles.metaValue}>
                {formatDisplayDate(linkedMember.expiryDate)}
              </Text>
            </View>

            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Days Left</Text>
              <Text
                style={[
                  styles.metaValue,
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
                {daysLeftLabel}
              </Text>
            </View>

            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Paid</Text>
              <Text style={[styles.metaValue, { color: colors.accent }]}>
                ₹{linkedMember.amountPaid.toLocaleString('en-IN')}
              </Text>
            </View>

            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Due</Text>
              <Text
                style={[
                  styles.metaValue,
                  { color: pending > 0 ? colors.warning : colors.muted },
                ]}
              >
                ₹{pending.toLocaleString('en-IN')}
              </Text>
            </View>
          </Card>
        ) : (
          <Card>
            <EmptyState
              icon={
                <Ionicons
                  name="barbell-outline"
                  size={26}
                  color={colors.accent}
                />
              }
              title="No Plan Yet"
              description="Your account is registered as a Member. Ask the gym admin to assign your membership plan."
            />
          </Card>
        )}

        {/* Own Diet Plan (Read-only) */}
        <Card style={styles.card}>
          <View style={styles.headerRow}>
            <Text style={typography.subheading}>My Diet Plan</Text>
            <Badge
              label={dietExists ? 'Read-only' : 'None'}
              variant={dietExists ? 'muted' : 'warning'}
            />
          </View>

          {dietExists && linkedMember ? (
            <View style={styles.mealsList}>
              <View style={styles.mealBox}>
                <Text style={styles.mealTitle}>Breakfast</Text>
                <Text style={styles.mealBody}>
                  {linkedMember.dietPlan.breakfast || '—'}
                </Text>
              </View>

              <View style={styles.mealBox}>
                <Text style={styles.mealTitle}>Lunch</Text>
                <Text style={styles.mealBody}>
                  {linkedMember.dietPlan.lunch || '—'}
                </Text>
              </View>

              <View style={styles.mealBox}>
                <Text style={styles.mealTitle}>Snack</Text>
                <Text style={styles.mealBody}>
                  {linkedMember.dietPlan.snack || '—'}
                </Text>
              </View>

              <View style={styles.mealBox}>
                <Text style={styles.mealTitle}>Dinner</Text>
                <Text style={styles.mealBody}>
                  {linkedMember.dietPlan.dinner || '—'}
                </Text>
              </View>

              {linkedMember.dietPlan.notes ? (
                <View style={styles.mealBox}>
                  <Text style={styles.mealTitle}>Coach Notes</Text>
                  <Text style={styles.mealBody}>
                    {linkedMember.dietPlan.notes}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : (
            <EmptyState
              icon={
                <Ionicons
                  name="restaurant-outline"
                  size={24}
                  color={colors.accent}
                />
              }
              title="No Diet Plan Yet"
              description="Your trainer hasn't assigned a diet plan yet."
            />
          )}
        </Card>

        <Button
          title="Logout"
          variant="danger"
          onPress={logout}
          fullWidth
        />
      </ScrollView>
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
  card: {
    gap: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  identity: {
    flex: 1,
  },
  subtext: {
    ...typography.caption,
    marginTop: spacing.xs,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaLabel: {
    ...typography.caption,
  },
  metaValue: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  mealsList: {
    gap: spacing.sm,
  },
  mealBox: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  mealTitle: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  mealBody: {
    ...typography.body,
    fontSize: 14,
    lineHeight: 20,
  },
});
