'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bike,
  Car,
  ChevronRight,
  ClipboardList,
  FileCheck2,
  Footprints,
  Globe,
  Loader2,
  LogOut,
  Phone,
  Star,
  User as UserIcon,
  Wallet,
  Zap,
} from 'lucide-react';
import {
  formatUzs,
  ShopperVerificationStatus,
  VehicleType,
} from '@bozorlik/shared';
import { Badge, Button, Card, cn } from '@bozorlik/ui';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { AppShell } from '@/components/AppShell';
import { formatPhoneDisplay, VERIFICATION_BADGE_VARIANT } from '@/lib/utils';

export default function ProfilePage() {
  const router = useRouter();
  const { user, profile, isInitialized, logout } = useAuth();
  const { locale, setLocale, t, vehicleLabel, verificationLabel } = useI18n();

  useEffect(() => {
    if (isInitialized && !user) {
      router.replace('/login');
    }
  }, [isInitialized, user, router]);

  if (!isInitialized || !user) {
    return (
      <AppShell title={t('profileTitle')}>
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-brand-700" />
        </div>
      </AppShell>
    );
  }

  const VehicleIcon =
    profile?.vehicleType === VehicleType.CAR
      ? Car
      : profile?.vehicleType === VehicleType.BICYCLE
        ? Bike
        : profile?.vehicleType === VehicleType.SCOOTER
          ? Zap
          : Footprints;

  return (
    <AppShell title={t('profileTitle')}>
      <div className="space-y-4">
        {/* Identity Card */}
        <Card padding="md" className="rounded-3xl">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-brand-200/70">
                <UserIcon className="h-7 w-7" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-lg font-extrabold text-slate-900">
                  {user.fullName || 'Shopper'}
                </h2>
                <p className="mt-0.5 flex items-center gap-1.5 font-mono text-xs font-semibold text-slate-500">
                  <Phone className="h-3.5 w-3.5" />
                  {formatPhoneDisplay(user.phone)}
                </p>
              </div>
            </div>

            {profile && (
              <Badge
                variant={VERIFICATION_BADGE_VARIANT[profile.status]}
                size="md"
                dot={
                  profile.status === ShopperVerificationStatus.PENDING ||
                  profile.status === ShopperVerificationStatus.APPROVED
                }
                pulse={profile.status === ShopperVerificationStatus.PENDING}
              >
                {verificationLabel(profile.status)}
              </Badge>
            )}
          </div>

          {profile && (
            <div className="mt-5 grid grid-cols-3 gap-2 rounded-2xl border border-surface-border bg-surface-canvas p-3">
              <div className="text-center">
                <p className="text-[11px] font-semibold text-slate-500">
                  {t('ratingLabel')}
                </p>
                <p className="mt-0.5 flex items-center justify-center gap-1 text-sm font-extrabold text-slate-900 tabular-nums">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  {profile.ratingAvg > 0 ? profile.ratingAvg.toFixed(1) : '5.0'}
                </p>
              </div>

              <div className="border-x border-surface-border text-center">
                <p className="text-[11px] font-semibold text-slate-500">
                  {t('ordersCompletedLabel')}
                </p>
                <p className="mt-0.5 text-sm font-extrabold text-slate-900 tabular-nums">
                  {profile.completedOrdersCount}
                </p>
              </div>

              <div className="text-center">
                <p className="text-[11px] font-semibold text-slate-500">
                  {t('vehicleTypeLabel')}
                </p>
                <p className="mt-0.5 flex items-center justify-center gap-1 text-xs font-extrabold text-slate-900">
                  <VehicleIcon className="h-3.5 w-3.5 text-brand-700" />
                  <span className="truncate">
                    {vehicleLabel(profile.vehicleType)}
                  </span>
                </p>
              </div>
            </div>
          )}
        </Card>

        {/* Navigation Links */}
        <Card
          padding="none"
          className="overflow-hidden rounded-3xl divide-y divide-surface-border"
        >
          <Link
            href="/active"
            className="flex min-h-[56px] items-center justify-between px-4 py-3 transition hover:bg-surface-canvas"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                <ClipboardList className="h-5 w-5" />
              </div>
              <span className="text-sm font-bold text-slate-900">
                {t('viewHistoryLink')}
              </span>
            </div>
            <ChevronRight className="h-5 w-5 text-slate-400" />
          </Link>

          <Link
            href="/earnings"
            className="flex min-h-[56px] items-center justify-between px-4 py-3 transition hover:bg-surface-canvas"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <Wallet className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {t('viewEarningsLink')}
                </p>
                {profile && (
                  <p className="text-xs font-bold text-brand-700 tabular-nums">
                    {formatUzs(profile.balance, locale)}
                  </p>
                )}
              </div>
            </div>
            <ChevronRight className="h-5 w-5 text-slate-400" />
          </Link>

          <Link
            href="/onboarding"
            className="flex min-h-[56px] items-center justify-between px-4 py-3 transition hover:bg-surface-canvas"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <FileCheck2 className="h-5 w-5" />
              </div>
              <span className="text-sm font-bold text-slate-900">
                {t('viewOnboardingLink')}
              </span>
            </div>
            <ChevronRight className="h-5 w-5 text-slate-400" />
          </Link>
        </Card>

        {/* Language Selector Card */}
        <Card padding="md" className="rounded-3xl">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Globe className="h-4 w-4 text-brand-700" />
            <span>{t('languageLabel')}</span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setLocale('uz')}
              className={cn(
                'h-11 rounded-2xl border-2 text-sm font-extrabold transition cursor-pointer',
                locale === 'uz'
                  ? 'border-brand-700 bg-brand-50 text-brand-800'
                  : 'border-surface-border bg-white text-slate-600 hover:bg-surface-canvas',
              )}
            >
              O‘zbekcha
            </button>
            <button
              type="button"
              onClick={() => setLocale('ru')}
              className={cn(
                'h-11 rounded-2xl border-2 text-sm font-extrabold transition cursor-pointer',
                locale === 'ru'
                  ? 'border-brand-700 bg-brand-50 text-brand-800'
                  : 'border-surface-border bg-white text-slate-600 hover:bg-surface-canvas',
              )}
            >
              Русский
            </button>
          </div>
        </Card>

        {/* Logout */}
        <Button
          type="button"
          variant="danger"
          size="xl"
          fullWidth
          onClick={logout}
          leftIcon={<LogOut className="h-4 w-4" />}
          className="h-14 font-extrabold"
        >
          {t('logout')}
        </Button>
      </div>
    </AppShell>
  );
}
