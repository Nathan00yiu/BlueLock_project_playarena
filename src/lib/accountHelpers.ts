/**
 * Pure Account No. & password validation/normalization helpers.
 * Zero browser/Next dependencies so Node unit tests can import directly.
 */

export const ACCOUNT_EMAIL_DOMAIN = "accounts.bluelock-arena.local";
export const ACCOUNT_NO_REGEX = /^[A-Za-z0-9_-]{4,20}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD_LENGTH = 6;
export const MAX_PASSWORD_LENGTH = 72;

export function normalizeAccountNo(raw: string): string {
  return raw.trim().toUpperCase();
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateEmail(raw: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const normalized = normalizeEmail(raw);
  if (!normalized) {
    return { valid: false, normalized, error: "Email address is required." };
  }
  if (!EMAIL_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: "Please enter a valid email address.",
    };
  }
  return { valid: true, normalized };
}

/**
 * Resolves a login identifier to an auth email:
 * - Real email (contains '@') -> normalized lowercase email
 * - Account No. (no '@') -> internal legacy Account No. email mapping
 */
export function resolveAuthEmail(identifier: string): {
  valid: boolean;
  email: string;
  isRealEmail: boolean;
  error?: string;
} {
  const trimmed = identifier.trim();
  if (!trimmed) {
    return {
      valid: false,
      email: "",
      isRealEmail: false,
      error: "Email address or Account No. is required.",
    };
  }
  if (trimmed.includes("@")) {
    const check = validateEmail(trimmed);
    return {
      valid: check.valid,
      email: check.normalized,
      isRealEmail: true,
      error: check.error,
    };
  }
  const accCheck = validateAccountNo(trimmed);
  return {
    valid: accCheck.valid,
    email: accCheck.valid ? accountNoToEmail(accCheck.normalized) : "",
    isRealEmail: false,
    error: accCheck.error,
  };
}

export function validateAccountNo(raw: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const normalized = normalizeAccountNo(raw);
  if (!normalized) {
    return { valid: false, normalized, error: "Account No. is required." };
  }
  if (!ACCOUNT_NO_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: "Account No. must be 4–20 characters (letters, numbers, _ or -).",
    };
  }
  return { valid: true, normalized };
}

export function accountNoToEmail(accountNo: string): string {
  return `${normalizeAccountNo(accountNo).toLowerCase()}@${ACCOUNT_EMAIL_DOMAIN}`;
}

export function validatePassword(password: string): {
  valid: boolean;
  error?: string;
} {
  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    return {
      valid: false,
      error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
    };
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return {
      valid: false,
      error: `Password must be at most ${MAX_PASSWORD_LENGTH} characters.`,
    };
  }
  return { valid: true };
}
