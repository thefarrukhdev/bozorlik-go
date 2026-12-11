'use client';

import { Locale, RequestOtpResponseDto } from '@bozorlik/shared';
import { ArrowLeft, KeyRound, Phone, Sparkles, User } from 'lucide-react';
import React, { useState } from 'react';
import { BrandLogo } from './BrandLogo';
import { Button } from './Button';
import { Input } from './FormField';
import { LocaleSwitcher } from './LocaleSwitcher';

export interface DemoAccountChip {
  label: string;
  phone: string;
  badge?: string;
}

export interface OtpLoginCardProps {
  locale: Locale;
  onLocaleChange?: (locale: Locale) => void;
  panelLabel?: string;
  title: string;
  subtitle: string;
  onRequestOtp: (phone: string) => Promise<RequestOtpResponseDto>;
  onVerifyOtp: (payload: {
    phone: string;
    code: string;
    fullName?: string;
  }) => Promise<void>;
  showFullNameField?: boolean;
  demoAccounts?: DemoAccountChip[];
  externalError?: string | null;
  className?: string;
}

export function OtpLoginCard({
  locale,
  onLocaleChange,
  panelLabel,
  title,
  subtitle,
  onRequestOtp,
  onVerifyOtp,
  showFullNameField = false,
  demoAccounts = [],
  externalError,
  className,
}: OtpLoginCardProps) {
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('+998');
  const [code, setCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await onRequestOtp(phone.trim());
      setDevOtp(res.devOtp ?? null);
      setStep('otp');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : locale === 'ru'
            ? 'Ошибка отправки кода'
            : 'Kod yuborishda xatolik',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await onVerifyOtp({
        phone: phone.trim(),
        code: code.trim(),
        ...(fullName.trim() ? { fullName: fullName.trim() } : {}),
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : locale === 'ru'
            ? 'Неверный код'
            : 'Kod noto‘g‘ri yoki muddati tugagan',
      );
    } finally {
      setLoading(false);
    }
  };

  const displayedError = error ?? externalError;

  return (
    <div
      className={
        className ??
        'w-full max-w-md rounded-3xl border border-surface-border bg-white p-6 shadow-elevated sm:p-7'
      }
    >
      <div className="mb-6 flex items-center justify-between gap-2">
        <BrandLogo panelLabel={panelLabel} size="md" />
        {onLocaleChange ? (
          <LocaleSwitcher locale={locale} onChange={onLocaleChange} />
        ) : null}
      </div>

      <h1 className="text-xl font-extrabold text-slate-900">{title}</h1>
      <p className="mt-1 text-sm text-slate-500">{subtitle}</p>

      {displayedError ? (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
          {displayedError}
        </div>
      ) : null}

      {step === 'phone' ? (
        <form onSubmit={handleRequestOtp} className="mt-5 space-y-4">
          <Input
            label={locale === 'ru' ? 'Номер телефона' : 'Telefon raqam'}
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+998901234567"
            leftIcon={<Phone className="h-4 w-4" />}
            required
          />

          {demoAccounts.length > 0 ? (
            <div className="space-y-1.5 rounded-2xl border border-surface-border bg-surface-canvas p-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {locale === 'ru' ? 'Демо аккаунты' : 'Tezkor demo hisoblar'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {demoAccounts.map((acc) => (
                  <button
                    key={acc.phone}
                    type="button"
                    onClick={() => setPhone(acc.phone)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-surface-border bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-brand-400 hover:text-brand-700 cursor-pointer"
                  >
                    <span>{acc.label}</span>
                    {acc.badge ? (
                      <span className="rounded-md bg-brand-50 px-1.5 py-0.5 text-[10px] font-bold text-brand-700">
                        {acc.badge}
                      </span>
                    ) : null}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            loading={loading}
          >
            {locale === 'ru' ? 'Получить код' : 'Tasdiqlash kodini olish'}
          </Button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
          <button
            type="button"
            onClick={() => {
              setStep('phone');
              setCode('');
              setError(null);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:underline cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {phone}
          </button>

          {devOtp ? (
            <button
              type="button"
              onClick={() => setCode(devOtp)}
              className="flex w-full items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-left text-xs font-semibold text-amber-900 hover:bg-amber-100/80 cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-amber-600" />
                Dev OTP: <span className="font-mono text-sm font-extrabold">{devOtp}</span>
              </span>
              <span className="rounded-lg bg-white px-2 py-0.5 text-[11px] font-bold text-amber-700">
                {locale === 'ru' ? 'Вставить' : 'To‘ldirish'}
              </span>
            </button>
          ) : null}

          <Input
            label={locale === 'ru' ? '6-значный код' : '6 xonali OTP kod'}
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="123456"
            leftIcon={<KeyRound className="h-4 w-4" />}
            required
          />

          {showFullNameField ? (
            <Input
              label={
                locale === 'ru'
                  ? 'Ваше имя (для новых пользователей)'
                  : 'Ismingiz (yangi foydalanuvchi uchun)'
              }
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={locale === 'ru' ? 'Например, Малика' : 'Masalan, Malika'}
              leftIcon={<User className="h-4 w-4" />}
            />
          ) : null}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            loading={loading}
          >
            {locale === 'ru' ? 'Войти' : 'Tasdiqlash va kirish'}
          </Button>
        </form>
      )}
    </div>
  );
}
