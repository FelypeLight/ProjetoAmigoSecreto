import { z } from 'zod';

export const EMAIL_ERROR_MESSAGE = 'Por favor, informe um e-mail válido.';

const STRICT_EMAIL_REGEX =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*\.[a-z]{2,63}$/i;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  if (!normalized || normalized.length > 160 || normalized.includes('..')) {
    return false;
  }
  const atIndex = normalized.indexOf('@');
  if (atIndex <= 0 || atIndex !== normalized.lastIndexOf('@')) {
    return false;
  }
  const localPart = normalized.slice(0, atIndex);
  if (localPart.startsWith('.') || localPart.endsWith('.') || localPart.length > 64) {
    return false;
  }
  return STRICT_EMAIL_REGEX.test(normalized);
}

export const strictEmailSchema = z
  .string({
    required_error: EMAIL_ERROR_MESSAGE,
    invalid_type_error: EMAIL_ERROR_MESSAGE,
  })
  .trim()
  .toLowerCase()
  .refine((val) => isValidEmail(val), {
    message: EMAIL_ERROR_MESSAGE,
  });
