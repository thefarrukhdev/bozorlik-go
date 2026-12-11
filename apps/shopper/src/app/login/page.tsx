'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { ShopperVerificationStatus } from '@bozorlik/shared';
import { OtpLoginCard } from '@bozorlik/ui';
import { shopperApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { normalizeUzPhoneInput } from '@/lib/utils';

export default function LoginPage() {
  const router = useRouter();
  const { user, profile, isInitialized, loginWithAuth } = useAuth();
  const { locale, setLocale, t } = useI18n();

  useEffect(() => {
    if (!isInitialized || !user) return;
    if (profile?.status === ShopperVerificationStatus.APPROVED) {
      router.replace('/');
    } else {
      router.replace('/onboarding');
    }
  }, [isInitialized, user, profile, router]);

  if (!isInitialized || user) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center justify-center bg-surface-canvas px-4">
        <Loader2 className="h-8 w-8 animate-spin text-brand-700" />
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center bg-surface-canvas px-4 py-8">
      <OtpLoginCard
        locale={locale}
        onLocaleChange={setLocale}
        panelLabel="Shopper"
        title={t('loginTitle')}
        subtitle={t('loginSubtitle')}
        onRequestOtp={async (rawPhone) => {
          const normalized = normalizeUzPhoneInput(rawPhone);
          if (normalized.length < 13) {
            throw new Error(t('phonePlaceholder'));
          }
          return shopperApi.requestOtp(normalized);
        }}
        onVerifyOtp={async ({ phone, code }) => {
          const normalized = normalizeUzPhoneInput(phone);
          const auth = await shopperApi.verifyOtp(normalized, code);
          const nextProfile = await loginWithAuth(auth);
          if (nextProfile?.status === ShopperVerificationStatus.APPROVED) {
            router.replace('/');
          } else {
            router.replace('/onboarding');
          }
        }}
        demoAccounts={[
          {
            label: '+998902220001',
            phone: '+998902220001',
            badge: locale === 'ru' ? 'Одобрен' : 'Tasdiqlangan',
          },
          {
            label: '+998902220003',
            phone: '+998902220003',
            badge: locale === 'ru' ? 'Ожидает' : 'Kutilmoqda',
          },
        ]}
      />

      <p className="mt-6 text-center text-xs font-medium text-stone-400">
        BozorlikGo Personal Shopper • Tashkent PWA
      </p>
    </main>
  );
}
