import { Stack } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Button, Card } from '../../components';
import { useAuth } from '../../context/AuthContext';
import { useMembers } from '../../context/MemberContext';
import { ENV } from '../../services';
import { colors, radius, spacing, typography } from '../../theme';
import { getPendingAmount } from '../../utils/member';

export default function AdminProfileScreen() {
  const { user, logout } = useAuth();
  const { members, resetMockData } = useMembers();
  const [resetting, setResetting] = useState(false);

  const summary = useMemo(() => {
    let collected = 0;
    let pending = 0;
    for (const m of members) {
      collected += m.amountPaid;
      pending += getPendingAmount(m);
    }
    return { collected, pending };
  }, [members]);

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', style: 'destructive', onPress: logout },
    ]);
  };

  const handleResetDemo = () => {
    Alert.alert(
      'Reset Demo Data',
      'Restore the 8 default demo members and payment records? Any custom changes will be overwritten.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            setResetting(true);
            try {
              await resetMockData();
              Alert.alert('Done', 'Demo members and payments restored.');
            } finally {
              setResetting(false);
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <Stack.Screen options={{ title: 'Admin Profile' }} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topCards}>
          <Card style={styles.card}>
            <View style={styles.avatarRow}>
              <Image
                source={require('../../assets/gym-logo.jpg')}
                style={styles.logoAvatar}
                resizeMode="cover"
              />
              <View style={styles.info}>
                <Text style={typography.heading}>
                  {user?.name ?? 'Gym Admin'}
                </Text>
                <Text style={styles.meta}>{user?.email}</Text>
              </View>
              <Badge label="Admin" variant="accent" showDot />
            </View>

            <View style={styles.divider} />

            <View style={styles.row}>
              <Text style={styles.label}>Phone</Text>
              <Text style={styles.value}>{user?.phone || '—'}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>Gym Brand</Text>
              <Text style={styles.value}>Lean &amp; Fit Gym</Text>
            </View>
          </Card>

          <Card style={styles.card}>
            <Text style={typography.subheading}>Gym Summary</Text>
            <View style={styles.row}>
              <Text style={styles.label}>Total Members</Text>
              <Text style={styles.value}>{members.length}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>Total Collected</Text>
              <Text style={[styles.value, { color: colors.accent }]}>
                ₹{summary.collected.toLocaleString('en-IN')}
              </Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>Total Pending Due</Text>
              <Text style={[styles.value, { color: colors.warning }]}>
                ₹{summary.pending.toLocaleString('en-IN')}
              </Text>
            </View>
          </Card>
        </View>

        <View style={styles.footerActions}>
          {ENV.USE_MOCK_API ? (
            <Button
              title="Reset Demo Data"
              variant="secondary"
              onPress={handleResetDemo}
              loading={resetting}
              fullWidth
            />
          ) : null}
          <Button
            title="Logout"
            variant="danger"
            onPress={handleLogout}
            fullWidth
          />
        </View>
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
  topCards: {
    gap: spacing.lg,
  },
  card: {
    gap: spacing.md,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  logoAvatar: {
    width: 54,
    height: 54,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.accent,
  },
  info: {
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
  row: {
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
  footerActions: {
    gap: spacing.md,
  },
});
