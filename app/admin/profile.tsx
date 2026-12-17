import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Button, Card } from '../../components';
import { useAuth } from '../../context/AuthContext';
import { colors, spacing, typography } from '../../theme';

export default function AdminProfileScreen() {
  const { user, logout } = useAuth();

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <View style={styles.container}>
        <Card style={styles.card}>
          <View style={styles.row}>
            <View style={styles.info}>
              <Text style={typography.heading}>{user?.name ?? 'Admin'}</Text>
              <Text style={styles.meta}>{user?.email}</Text>
              <Text style={styles.meta}>{user?.phone}</Text>
            </View>
            <Badge label="Admin" variant="accent" showDot />
          </View>
        </Card>

        <View style={styles.footer}>
          <Button
            title="Logout"
            variant="danger"
            onPress={logout}
            fullWidth
          />
        </View>
      </View>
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
    padding: spacing.lg,
    gap: spacing.lg,
  },
  card: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  info: {
    flex: 1,
  },
  meta: {
    ...typography.caption,
    marginTop: spacing.xs,
  },
  footer: {
    marginTop: 'auto',
  },
});
