import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useState } from 'react';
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
import { Badge, Button, Card, Input } from '../components';
import { useAuth } from '../context/AuthContext';
import { colors, radius, spacing, typography } from '../theme';
import { validateEmail } from '../utils/validation';

interface LoginErrors {
  email?: string;
  password?: string;
}

export default function AuthScreen() {
  const { login } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<LoginErrors>({});

  const handleLogin = async () => {
    const emailError = validateEmail(loginEmail);
    const passwordError = loginPassword ? undefined : 'Password is required';

    if (emailError || passwordError) {
      setErrors({ email: emailError, password: passwordError });
      return;
    }

    setSubmitting(true);
    try {
      const result = await login(loginEmail, loginPassword);
      if (!result.ok) {
        if (result.field === 'general') {
          Alert.alert('Login Failed', result.message);
        } else {
          setErrors({ [result.field]: result.message });
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoAdmin = () => {
    setLoginEmail('admin@gym.com');
    setLoginPassword('admin123');
    setErrors({});
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Gym Logo */}
          <View style={styles.logoContainer}>
            <View style={styles.logoBadge}>
              <MaterialCommunityIcons
                name="dumbbell"
                size={34}
                color={colors.accent}
              />
            </View>
            <Text style={styles.brandTitle}>IRONPULSE</Text>
            <Text style={styles.brandSubtitle}>Gym Owner Admin Console</Text>
          </View>

          {/* Admin Login Card */}
          <Card style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={typography.heading}>Admin Sign In</Text>
              <Badge label="Admin Only" variant="accent" showDot />
            </View>

            <Input
              label="Admin Email"
              placeholder="admin@gym.com"
              value={loginEmail}
              onChangeText={(text) => {
                setLoginEmail(text);
                if (errors.email) {
                  setErrors((prev) => ({ ...prev, email: undefined }));
                }
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              error={errors.email}
            />

            <Input
              label="Password"
              placeholder="Enter admin password"
              value={loginPassword}
              onChangeText={(text) => {
                setLoginPassword(text);
                if (errors.password) {
                  setErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              error={errors.password}
              rightElement={
                <Pressable
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={8}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={colors.muted}
                  />
                </Pressable>
              }
            />

            <Button
              title="Sign In"
              onPress={handleLogin}
              loading={submitting}
              fullWidth
              style={styles.submitBtn}
            />

            <View style={styles.demoBox}>
              <Text style={styles.demoHeading}>Demo Admin (tap to fill)</Text>
              <Pressable style={styles.demoChip} onPress={fillDemoAdmin}>
                <Text style={styles.demoRole}>Admin</Text>
                <Text style={styles.demoCreds}>admin@gym.com / admin123</Text>
              </Pressable>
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
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xxl,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  logoBadge: {
    width: 68,
    height: 68,
    borderRadius: radius.xl,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  brandTitle: {
    ...typography.title,
    letterSpacing: 2,
  },
  brandSubtitle: {
    ...typography.caption,
    marginTop: spacing.xs,
  },
  card: {
    padding: spacing.lg,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xl,
    gap: spacing.sm,
  },
  submitBtn: {
    marginTop: spacing.xs,
  },
  demoBox: {
    marginTop: spacing.xl,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  demoHeading: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  demoChip: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  demoRole: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  demoCreds: {
    color: colors.text,
    fontSize: 12,
  },
});
