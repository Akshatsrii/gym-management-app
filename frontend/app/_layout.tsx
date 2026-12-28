import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { MemberProvider, useMembers } from '../context/MemberContext';
import { colors } from '../theme';

function RootNavigator() {
  const { user, isLoading: authLoading } = useAuth();
  const { isLoading: membersLoading } = useMembers();
  const segments = useSegments();
  const router = useRouter();

  const isBooting = authLoading || (Boolean(user) && membersLoading);

  useEffect(() => {
    if (authLoading) return;

    const topSegment = segments[0];

    if (!user) {
      if (topSegment !== 'auth') {
        router.replace('/auth');
      }
      return;
    }

    if (topSegment !== 'admin') {
      router.replace('/admin');
    }
  }, [user, authLoading, segments, router]);

  if (isBooting) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="auth" options={{ headerShown: false }} />
      <Stack.Screen name="admin/index" options={{ headerShown: false }} />
      <Stack.Screen name="admin/profile" options={{ title: 'Admin Profile' }} />
      <Stack.Screen name="admin/member-form" options={{ title: 'Member Details' }} />
      <Stack.Screen
        name="admin/member-subscription"
        options={{ title: 'Subscription & Payment' }}
      />
      <Stack.Screen name="admin/member/[id]" options={{ title: 'Member Details' }} />
      <Stack.Screen name="admin/payments" options={{ title: 'Payments' }} />
      <Stack.Screen name="admin/diet-plans" options={{ title: 'Diet Plans' }} />
      <Stack.Screen name="admin/reminders" options={{ title: 'Reminders' }} />
    </Stack>
  );
}

function MemberGate({ children }: { children: React.ReactNode }) {
  const { user, isLoading: authLoading } = useAuth();
  return (
    <MemberProvider
      isAuthenticated={Boolean(user)}
      isAuthLoading={authLoading}
    >
      {children}
    </MemberProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <MemberGate>
          <StatusBar style="light" />
          <RootNavigator />
        </MemberGate>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
