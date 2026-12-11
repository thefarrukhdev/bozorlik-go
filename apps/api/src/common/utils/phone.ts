import { BadRequestException } from '@nestjs/common';

/**
 * Normalizes Uzbekistan phone numbers to E.164 format (+998XXXXXXXXX).
 * Accepts "+998901234567", "998901234567", "901234567", or formatted variants with spaces/dashes.
 */
export function normalizeUzPhone(input: string): string {
  const digits = input.replace(/\D/g, '');

  let normalized: string;
  if (digits.length === 12 && digits.startsWith('998')) {
    normalized = `+${digits}`;
  } else if (digits.length === 9) {
    normalized = `+998${digits}`;
  } else {
    throw new BadRequestException(
      'Telefon raqam noto‘g‘ri formatda. Namuna: +998901234567',
    );
  }

  if (!/^\+998\d{9}$/.test(normalized)) {
    throw new BadRequestException(
      'Telefon raqam noto‘g‘ri formatda. Namuna: +998901234567',
    );
  }

  return normalized;
}
