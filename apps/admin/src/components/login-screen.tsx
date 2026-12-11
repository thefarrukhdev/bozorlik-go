'use client';

import React from 'react';
import { DemoAccountChip, OtpLoginCard } from '@bozorlik/ui';
import { ShieldCheck } from 'lucide-react';
import { adminApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';

const DEMO_ACCOUNTS: DemoAccountChip[] = [
  { label: 'Admin', phone: '+998901110001', badge: 'ADMIN' },
  { label: 'Operator', phone: '+998901110002', badge: 'OPERATOR' },
];

export function LoginScreen() {
  const { locale, setLocale, t } = useI18n();
  const { completeLogin, roleDenied, clearRoleDenied } = useAuth();

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#062818] px-4 py-10">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(16,185,129,0.22),transparent_45%),radial-gradient(circle_at_bottom_left,rgba(249,115,22,0.12),transparent_45%)]" />

      <div className="relative z-10 flex w-full max-w-md flex-col items-center">
        <OtpLoginCard
          locale={locale}
          onLocaleChange={setLocale}
          panelLabel="Admin"
          title={t('loginTitle')}
          subtitle={t('loginSubtitle')}
          demoAccounts={DEMO_ACCOUNTS}
          externalError={roleDenied ? t('roleDeniedError') : null}
          onRequestOtp={async (phone) => {
            clearRoleDenied();
            const cleaned = phone.replace(/\s+/g, '');
            return adminApi.requestOtp(cleaned);
          }}
          onVerifyOtp={async ({ phone, code }) => {
            clearRoleDenied();
            const cleaned = phone.replace(/\s+/g, '');
            const auth = await adminApi.verifyOtp(cleaned, code);
            const ok = completeLogin(auth);
            if (!ok) {
              throw new Error(t('roleDeniedError'));
            }
          }}
        />

        <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-brand-800/60 px-3.5 py-1.5 text-xs font-medium text-emerald-100/80 backdrop-blur-sm">
          <ShieldCheck className="h-3.5 w-3.5 text-brand-500" />
          <span>{t('brandSub')}</span>
        </div>
      </div>
    </div>
  );
}
