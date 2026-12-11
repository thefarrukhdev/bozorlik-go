'use client';

import { UserRole } from '@bozorlik/shared';
import { DemoAccountChip, OtpLoginCard, useToast } from '@bozorlik/ui';
import React from 'react';
import { requestOtp, verifyOtp } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';

export interface CustomerOtpCardProps {
  onSuccess?: () => void;
  className?: string;
}

const DEMO_CUSTOMER_ACCOUNTS: DemoAccountChip[] = [
  {
    label: 'Aziz Karimov',
    phone: '+998903330001',
    badge: 'Demo',
  },
];

function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('998')) return `+${digits}`;
  if (digits.length === 9) return `+998${digits}`;
  return `+${digits}`;
}

/**
 * Customer-facing OTP login card wired to @bozorlik/ui OtpLoginCard.
 */
export function CustomerOtpCard({
  onSuccess,
  className,
}: CustomerOtpCardProps) {
  const { locale, setLocale, t } = useI18n();
  const { loginWithResponse } = useAuth();
  const toast = useToast();

  const handleRequestOtp = async (rawPhone: string) => {
    const normalized = normalizePhone(rawPhone);
    if (!/^\+998\d{9}$/.test(normalized)) {
      throw new Error(t.auth.phoneInvalid);
    }
    return requestOtp(normalized);
  };

  const handleVerifyOtp = async (payload: {
    phone: string;
    code: string;
    fullName?: string;
  }) => {
    const normalized = normalizePhone(payload.phone);
    if (!/^\+998\d{9}$/.test(normalized)) {
      throw new Error(t.auth.phoneInvalid);
    }
    const trimmedCode = payload.code.trim();
    if (!trimmedCode) {
      throw new Error(t.auth.otpInvalid);
    }

    const authRes = await verifyOtp({
      phone: normalized,
      code: trimmedCode,
      role: UserRole.CUSTOMER,
      fullName: payload.fullName?.trim() || undefined,
    });
    loginWithResponse(authRes);
    toast.success(t.auth.welcomeBack);
    onSuccess?.();
  };

  return (
    <OtpLoginCard
      locale={locale}
      onLocaleChange={setLocale}
      title={t.auth.title}
      subtitle={t.auth.subtitle}
      onRequestOtp={handleRequestOtp}
      onVerifyOtp={handleVerifyOtp}
      showFullNameField={true}
      demoAccounts={DEMO_CUSTOMER_ACCOUNTS}
      className={className}
    />
  );
}
