const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_10_DIGIT_REGEX = /^\d{10}$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizePhone(phone: string): string {
  return phone.replace(/[\s-]/g, '').trim();
}

export function validateName(name: string): string | undefined {
  const trimmed = name.trim();
  if (!trimmed) return 'Name is required';
  if (trimmed.length < 2) return 'Name must be at least 2 characters';
  return undefined;
}

export function validateEmail(email: string): string | undefined {
  const normalized = normalizeEmail(email);
  if (!normalized) return 'Email is required';
  if (!EMAIL_REGEX.test(normalized)) return 'Enter a valid email address';
  return undefined;
}

export function validatePhone(phone: string): string | undefined {
  const digits = normalizePhone(phone);
  if (!digits) return 'Phone number is required';
  if (!PHONE_10_DIGIT_REGEX.test(digits)) {
    return 'Enter a valid 10-digit phone number';
  }
  return undefined;
}

export function validatePassword(password: string): string | undefined {
  if (!password) return 'Password is required';
  if (password.length < 6) {
    return 'Password must be at least 6 characters';
  }
  return undefined;
}

export function validateConfirmPassword(
  password: string,
  confirmPassword: string
): string | undefined {
  if (!confirmPassword) return 'Please confirm your password';
  if (password !== confirmPassword) return 'Passwords do not match';
  return undefined;
}

export function normalizeDigits(value: string): string {
  return value.replace(/\D/g, '');
}

/** Sanitizes phone input during typing/pasting to at most 10 local digits. */
export function sanitizePhoneInput(value: string): string {
  const digits = normalizeDigits(value);
  return digits.length > 10 ? digits.slice(-10) : digits;
}

/** Strips non-numeric characters for integer currency/amount inputs. */
export function sanitizeNumericInput(value: string): string {
  return value.replace(/[^0-9]/g, '');
}

/** Checks that a 10-digit phone number does not match any existing member (excluding excludeId). */
export function isDuplicatePhone(
  phone: string,
  existingPhones: { id: string; phone: string }[],
  excludeId?: string
): boolean {
  const target = normalizeDigits(phone).slice(-10);
  if (!target) return false;
  return existingPhones.some((item) => {
    if (excludeId && item.id === excludeId) return false;
    const itemDigits = normalizeDigits(item.phone).slice(-10);
    return itemDigits === target;
  });
}
