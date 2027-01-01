export function formatCurrencyBRL(cents: number): string {
  if (!cents || cents <= 0) {
    return 'Livre / A combinar';
  }
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(cents / 100);
}

export function parseBRLToCents(input: string): number {
  const cleaned = input.replace(/[^\d,.]/g, '').trim();
  if (!cleaned) return 0;

  // Handle Brazilian decimal formatting: "150,50" or "1.250,00" or "150"
  let normalized = cleaned;
  if (cleaned.includes(',') && cleaned.includes('.')) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (cleaned.includes(',')) {
    normalized = cleaned.replace(',', '.');
  }

  const value = Number.parseFloat(normalized);
  if (Number.isNaN(value) || value < 0) return 0;
  return Math.round(value * 100);
}

export function formatDateBR(dateString: string): string {
  if (!dateString) return '—';
  // Parse YYYY-MM-DD safely without UTC shift
  const parts = dateString.slice(0, 10).split('-');
  if (parts.length !== 3) return dateString;
  const [year, month, day] = parts;
  return `${day}/${month}/${year}`;
}

export function formatDateTimeBR(dateTimeString: string): string {
  if (!dateTimeString) return '—';
  // Normalize SQLite datetime('now') ("YYYY-MM-DD HH:MM:SS") as UTC ISO
  const normalized =
    dateTimeString.includes('T') || dateTimeString.endsWith('Z')
      ? dateTimeString
      : `${dateTimeString.replace(' ', 'T')}Z`;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return dateTimeString;
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(parsed);
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function buildInviteUrl(inviteToken: string): string {
  return `${window.location.origin}/convite/${inviteToken}`;
}

export function formatCentsToInput(cents: number): string {
  if (!cents || cents <= 0) return '0,00';
  return (cents / 100).toFixed(2).replace('.', ',');
}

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
