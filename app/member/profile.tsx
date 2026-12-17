import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import React from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Button, Card } from '../../components';
import { useAuth } from '../../context/AuthContext';
import { useMembers } from '../../context/MemberContext';
import { colors, radius, spacing, typography } from '../../theme';
import { normalizeEmail } from '../../utils/validation';

export default function MemberProfileScreen() {
  const { user, logout } = useAuth();
  const { members, getMemberById } = useMembers();

  const linkedMember =
    (user?.memberId ? getMemberById(user.memberId) : undefined) ??
    members.find(
      (m) => normalizeEmail(m.email) === normalizeEmail(user?.email ?? '')
    );

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', style: 'destructive', onPress: logout },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <Stack.Screen options={{ title: 'Profile' }} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Card style={styles.card}>
          <View style={styles.avatarRow}>
            <View style={styles.avatar}>
              <Ionicons
                name="person-outline"
                size={28}
                color={colors.accent}
              />
            </View>
            <View style={styles.identity}>
              <Text style={typography.heading}>{user?.name ?? 'Member'}</Text>
              <Text style={styles.meta}>{user?.email}</Text>
            </View>
            <Badge label="Member" variant="accent" showDot />
          </View>

          <View style={styles.divider} />

          <View style={styles.infoRow}>
            <Text style={styles.label}>Phone</Text>
            <Text style={styles.value}>{user?.phone || '—'}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.label}>Membership</Text>
            <Text style={styles.value}>
              {linkedMember ? `${linkedMember.plan} Plan` : 'No Plan Yet'}
            </Text>
          </View>
        </Card>

        <Button
          title="Logout"
          variant="danger"
          onPress={handleLogout}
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
    flexGrow: 1,
    padding: spacing.lg,
    gap: spacing.lg,
    justifyContent: 'space-between',
  },
  card: {
    gap: spacing.md,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: radius.full,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identity: {
    flex: 1,
  },
  meta: {
    ...typography.caption,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    ...typography.caption,
  },
  value: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
});
