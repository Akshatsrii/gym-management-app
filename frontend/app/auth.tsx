import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Input } from '../components';
import { useAuth } from '../context/AuthContext';
import { colors, radius, spacing, typography } from '../theme';
import {
  validateConfirmPassword,
  validateEmail,
  validateName,
  validatePassword,
} from '../utils/validation';

type AuthMode = 'login' | 'signup';

interface AuthErrors {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

export default function AuthScreen() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [submitting, setSubmitting] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errors, setErrors] = useState<AuthErrors>({});

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrors({});
  };

  const handleLogin = async () => {
    const emailError = validateEmail(email);
    const passwordError = password ? undefined : 'Password is required';

    if (emailError || passwordError) {
      setErrors({ email: emailError, password: passwordError });
      return;
    }

    setSubmitting(true);
    try {
      const result = await login(email, password);
      if (!result.ok) {
        if (result.field === 'general') {
          Alert.alert('Sign In Failed', result.message);
        } else {
          setErrors({ [result.field]: result.message });
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignup = async () => {
    const nameError = validateName(name);
    const emailError = validateEmail(email);
    const passwordError = validatePassword(password);
    const confirmError = validateConfirmPassword(password, confirmPassword);

    if (nameError || emailError || passwordError || confirmError) {
      setErrors({
        name: nameError,
        email: emailError,
        password: passwordError,
        confirmPassword: confirmError,
      });
      return;
    }

    setSubmitting(true);
    try {
      const result = await register(name, email, password);
      if (!result.ok) {
        if (result.field === 'general') {
          Alert.alert('Sign Up Failed', result.message);
        } else {
          setErrors({ [result.field]: result.message });
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoAdmin = () => {
    setMode('login');
    setEmail('admin@gym.com');
    setPassword('admin123');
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
          {/* Lean & Fit Gym Brand Header */}
          <View style={styles.logoContainer}>
            <Image
              source={require('../assets/gym-logo.jpg')}
              style={styles.logoImage}
              resizeMode="cover"
            />
            <Text style={styles.brandTitle}>Lean &amp; Fit Gym</Text>
            <Text style={styles.brandSubtitle}>Owner Management Console</Text>
          </View>

          {/* Auth Card */}
          <Card style={styles.card}>
            {/* Sign In / Sign Up Tabs */}
            <View style={styles.tabRow}>
              <Pressable
                onPress={() => switchMode('login')}
                style={[styles.tabBtn, mode === 'login' && styles.tabBtnActive]}
              >
                <Text
                  style={[
                    styles.tabText,
                    mode === 'login' && styles.tabTextActive,
                  ]}
                >
                  Sign In
                </Text>
              </Pressable>

              <Pressable
                onPress={() => switchMode('signup')}
                style={[
                  styles.tabBtn,
                  mode === 'signup' && styles.tabBtnActive,
                ]}
              >
                <Text
                  style={[
                    styles.tabText,
                    mode === 'signup' && styles.tabTextActive,
                  ]}
                >
                  Sign Up
                </Text>
              </Pressable>
            </View>

            <View style={styles.cardHeader}>
              <Text style={typography.heading}>
                {mode === 'login' ? 'Welcome Back' : 'Create Owner Account'}
              </Text>
              <Text style={styles.cardSub}>
                {mode === 'login'
                  ? 'Sign in to manage customers, fees & diet plans'
                  : 'Register an admin account to access your gym console'}
              </Text>
            </View>

            {mode === 'signup' ? (
              <Input
                label="Full Name"
                placeholder="e.g. Gym Owner"
                value={name}
                onChangeText={(text) => {
                  setName(text);
                  if (errors.name) {
                    setErrors((prev) => ({ ...prev, name: undefined }));
                  }
                }}
                error={errors.name}
              />
            ) : null}

            <Input
              label="Email"
              placeholder="owner@leanandfitgym.com"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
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
              placeholder={
                mode === 'login'
                  ? 'Enter your password'
                  : 'Minimum 6 characters'
              }
              value={password}
              onChangeText={(text) => {
                setPassword(text);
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

            {mode === 'signup' ? (
              <Input
                label="Confirm Password"
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChangeText={(text) => {
                  setConfirmPassword(text);
                  if (errors.confirmPassword) {
                    setErrors((prev) => ({
                      ...prev,
                      confirmPassword: undefined,
                    }));
                  }
                }}
                secureTextEntry={!showConfirm}
                autoCapitalize="none"
                autoCorrect={false}
                error={errors.confirmPassword}
                rightElement={
                  <Pressable
                    onPress={() => setShowConfirm((prev) => !prev)}
                    hitSlop={8}
                  >
                    <Ionicons
                      name={showConfirm ? 'eye-off-outline' : 'eye-outline'}
                      size={20}
                      color={colors.muted}
                    />
                  </Pressable>
                }
              />
            ) : null}

            <Button
              title={mode === 'login' ? 'Sign In' : 'Create Account'}
              onPress={mode === 'login' ? handleLogin : handleSignup}
              loading={submitting}
              fullWidth
              style={styles.submitBtn}
            />

            {mode === 'login' ? (
              <View style={styles.demoBox}>
                <Text style={styles.demoHeading}>
                  Quick fill test credentials
                </Text>
                <Pressable style={styles.demoChip} onPress={fillDemoAdmin}>
                  <Text style={styles.demoRole}>Admin</Text>
                  <Text style={styles.demoCreds}>admin@gym.com / admin123</Text>
                </Pressable>
              </View>
            ) : null}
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
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  logoImage: {
    width: 80,
    height: 80,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.accent,
    marginBottom: spacing.md,
  },
  brandTitle: {
    ...typography.title,
    letterSpacing: -0.4,
  },
  brandSubtitle: {
    ...typography.caption,
    marginTop: 2,
  },
  card: {
    padding: spacing.lg,
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: colors.background,
    borderRadius: radius.md,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.sm,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: colors.accent,
  },
  tabText: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '700',
  },
  tabTextActive: {
    color: colors.accentText,
  },
  cardHeader: {
    marginBottom: spacing.lg,
    gap: 4,
  },
  cardSub: {
    ...typography.caption,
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
