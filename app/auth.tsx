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
import { Button, Card, Input } from '../components';
import { useAuth } from '../context/AuthContext';
import { colors, radius, spacing, typography } from '../theme';
import {
  sanitizePhoneInput,
  validateConfirmPassword,
  validateEmail,
  validateName,
  validatePassword,
  validatePhone,
} from '../utils/validation';

type AuthTab = 'login' | 'register';

interface LoginErrors {
  email?: string;
  password?: string;
}

interface RegisterErrors {
  name?: string;
  phone?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

export default function AuthScreen() {
  const { login, register } = useAuth();
  const [activeTab, setActiveTab] = useState<AuthTab>('login');
  const [submitting, setSubmitting] = useState(false);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginErrors, setLoginErrors] = useState<LoginErrors>({});

  // Register state
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirm, setShowRegConfirm] = useState(false);
  const [regErrors, setRegErrors] = useState<RegisterErrors>({});

  const switchTab = (tab: AuthTab) => {
    setActiveTab(tab);
    setLoginErrors({});
    setRegErrors({});
  };

  const handleLogin = async () => {
    const emailError = validateEmail(loginEmail);
    const passwordError = loginPassword ? undefined : 'Password is required';

    if (emailError || passwordError) {
      setLoginErrors({ email: emailError, password: passwordError });
      return;
    }

    setSubmitting(true);
    try {
      const result = await login(loginEmail, loginPassword);
      if (!result.ok) {
        if (result.field === 'general') {
          Alert.alert('Login Failed', result.message);
        } else {
          setLoginErrors({ [result.field]: result.message });
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async () => {
    const errors: RegisterErrors = {
      name: validateName(regName),
      phone: validatePhone(regPhone),
      email: validateEmail(regEmail),
      password: validatePassword(regPassword),
      confirmPassword: validateConfirmPassword(regPassword, regConfirmPassword),
    };

    const hasError = Object.values(errors).some(Boolean);
    if (hasError) {
      setRegErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      const result = await register({
        name: regName,
        phone: regPhone,
        email: regEmail,
        password: regPassword,
      });
      if (!result.ok) {
        if (result.field === 'general') {
          Alert.alert('Registration Failed', result.message);
        } else {
          setRegErrors({ [result.field]: result.message });
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (email: string, password: string) => {
    setLoginEmail(email);
    setLoginPassword(password);
    setLoginErrors({});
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
            <Text style={styles.brandSubtitle}>Gym Management & Coaching</Text>
          </View>

          {/* Auth Card */}
          <Card style={styles.card}>
            {/* Tabs */}
            <View style={styles.tabBar}>
              <Pressable
                onPress={() => switchTab('login')}
                style={[
                  styles.tabButton,
                  activeTab === 'login' && styles.tabButtonActive,
                ]}
              >
                <Text
                  style={[
                    styles.tabLabel,
                    activeTab === 'login' && styles.tabLabelActive,
                  ]}
                >
                  Login
                </Text>
              </Pressable>

              <Pressable
                onPress={() => switchTab('register')}
                style={[
                  styles.tabButton,
                  activeTab === 'register' && styles.tabButtonActive,
                ]}
              >
                <Text
                  style={[
                    styles.tabLabel,
                    activeTab === 'register' && styles.tabLabelActive,
                  ]}
                >
                  Register
                </Text>
              </Pressable>
            </View>

            {activeTab === 'login' ? (
              <View>
                <Input
                  label="Email"
                  placeholder="you@example.com"
                  value={loginEmail}
                  onChangeText={(text) => {
                    setLoginEmail(text);
                    if (loginErrors.email) {
                      setLoginErrors((prev) => ({ ...prev, email: undefined }));
                    }
                  }}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  error={loginErrors.email}
                />

                <Input
                  label="Password"
                  placeholder="Enter your password"
                  value={loginPassword}
                  onChangeText={(text) => {
                    setLoginPassword(text);
                    if (loginErrors.password) {
                      setLoginErrors((prev) => ({
                        ...prev,
                        password: undefined,
                      }));
                    }
                  }}
                  secureTextEntry={!showLoginPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  error={loginErrors.password}
                  rightElement={
                    <Pressable
                      onPress={() => setShowLoginPassword((prev) => !prev)}
                      hitSlop={8}
                    >
                      <Ionicons
                        name={
                          showLoginPassword ? 'eye-off-outline' : 'eye-outline'
                        }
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

                {/* Demo Accounts Hint */}
                <View style={styles.demoBox}>
                  <Text style={styles.demoHeading}>Demo Accounts (tap to fill)</Text>
                  <View style={styles.demoRow}>
                    <Pressable
                      style={styles.demoChip}
                      onPress={() => fillDemo('admin@gym.com', 'admin123')}
                    >
                      <Text style={styles.demoRole}>Admin</Text>
                      <Text style={styles.demoCreds}>
                        admin@gym.com / admin123
                      </Text>
                    </Pressable>

                    <Pressable
                      style={styles.demoChip}
                      onPress={() => fillDemo('member@gym.com', 'member123')}
                    >
                      <Text style={styles.demoRole}>Member</Text>
                      <Text style={styles.demoCreds}>
                        member@gym.com / member123
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            ) : (
              <View>
                <Input
                  label="Full Name"
                  placeholder="e.g. Rahul Verma"
                  value={regName}
                  onChangeText={(text) => {
                    setRegName(text);
                    if (regErrors.name) {
                      setRegErrors((prev) => ({ ...prev, name: undefined }));
                    }
                  }}
                  autoCapitalize="words"
                  error={regErrors.name}
                />

                <Input
                  label="Phone Number"
                  placeholder="10-digit mobile number"
                  value={regPhone}
                  onChangeText={(text) => {
                    setRegPhone(sanitizePhoneInput(text));
                    if (regErrors.phone) {
                      setRegErrors((prev) => ({ ...prev, phone: undefined }));
                    }
                  }}
                  keyboardType="phone-pad"
                  maxLength={14}
                  error={regErrors.phone}
                />

                <Input
                  label="Email"
                  placeholder="you@example.com"
                  value={regEmail}
                  onChangeText={(text) => {
                    setRegEmail(text);
                    if (regErrors.email) {
                      setRegErrors((prev) => ({ ...prev, email: undefined }));
                    }
                  }}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  error={regErrors.email}
                />

                <Input
                  label="Password"
                  placeholder="Minimum 6 characters"
                  value={regPassword}
                  onChangeText={(text) => {
                    setRegPassword(text);
                    if (regErrors.password) {
                      setRegErrors((prev) => ({ ...prev, password: undefined }));
                    }
                  }}
                  secureTextEntry={!showRegPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  error={regErrors.password}
                  rightElement={
                    <Pressable
                      onPress={() => setShowRegPassword((prev) => !prev)}
                      hitSlop={8}
                    >
                      <Ionicons
                        name={
                          showRegPassword ? 'eye-off-outline' : 'eye-outline'
                        }
                        size={20}
                        color={colors.muted}
                      />
                    </Pressable>
                  }
                />

                <Input
                  label="Confirm Password"
                  placeholder="Re-enter your password"
                  value={regConfirmPassword}
                  onChangeText={(text) => {
                    setRegConfirmPassword(text);
                    if (regErrors.confirmPassword) {
                      setRegErrors((prev) => ({
                        ...prev,
                        confirmPassword: undefined,
                      }));
                    }
                  }}
                  secureTextEntry={!showRegConfirm}
                  autoCapitalize="none"
                  autoCorrect={false}
                  error={regErrors.confirmPassword}
                  rightElement={
                    <Pressable
                      onPress={() => setShowRegConfirm((prev) => !prev)}
                      hitSlop={8}
                    >
                      <Ionicons
                        name={
                          showRegConfirm ? 'eye-off-outline' : 'eye-outline'
                        }
                        size={20}
                        color={colors.muted}
                      />
                    </Pressable>
                  }
                />

                <Button
                  title="Create Member Account"
                  onPress={handleRegister}
                  loading={submitting}
                  fullWidth
                  style={styles.submitBtn}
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
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.background,
    borderRadius: radius.md,
    padding: spacing.xs,
    marginBottom: spacing.xl,
  },
  tabButton: {
    flex: 1,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.sm,
    alignItems: 'center',
  },
  tabButtonActive: {
    backgroundColor: colors.accent,
  },
  tabLabel: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: '700',
  },
  tabLabelActive: {
    color: colors.accentText,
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
  demoRow: {
    gap: spacing.sm,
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
