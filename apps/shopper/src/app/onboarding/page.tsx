'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Bike,
  Car,
  CheckCircle2,
  Clock,
  Footprints,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldAlert,
  Zap,
} from 'lucide-react';
import { ShopperVerificationStatus, VehicleType } from '@bozorlik/shared';
import {
  Badge,
  Button,
  Card,
  cn,
  Input,
  ProtectedImage,
  useToast,
} from '@bozorlik/ui';
import {
  getStoredAccessToken,
  resolveAssetUrl,
  shopperApi,
} from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { AppShell } from '@/components/AppShell';
import { FileUploadButton } from '@/components/ui/FileUploadButton';
import { VERIFICATION_BADGE_VARIANT } from '@/lib/utils';

export default function OnboardingPage() {
  const router = useRouter();
  const {
    user,
    profile,
    isInitialized,
    refreshProfile,
    setProfileState,
    logout,
  } = useAuth();
  const { t, vehicleLabel, verificationLabel } = useI18n();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState('');
  const [nameInitialized, setNameInitialized] = useState(false);
  const [vehicleType, setVehicleType] = useState<VehicleType>(
    VehicleType.SCOOTER,
  );
  const [idDocumentUrl, setIdDocumentUrl] = useState<string | null>(null);
  const [selfieUrl, setSelfieUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (isInitialized && !user) {
      router.replace('/login');
    }
  }, [isInitialized, user, router]);

  useEffect(() => {
    if (user?.fullName && !nameInitialized) {
      setFullName(user.fullName);
      setNameInitialized(true);
    }
    if (profile) {
      setVehicleType(profile.vehicleType);
      if (profile.idDocumentUrl) setIdDocumentUrl(profile.idDocumentUrl);
      if (profile.selfieUrl) setSelfieUrl(profile.selfieUrl);
    }
  }, [user, profile, nameInitialized]);

  if (!isInitialized || !user) {
    return (
      <AppShell title={t('onboardingTitle')} hideBottomNav hideShiftToggle>
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-brand-700" />
        </div>
      </AppShell>
    );
  }

  const vehicles: Array<{
    type: VehicleType;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { type: VehicleType.WALK, icon: Footprints },
    { type: VehicleType.BICYCLE, icon: Bike },
    { type: VehicleType.SCOOTER, icon: Zap },
    { type: VehicleType.CAR, icon: Car },
  ];

  async function handleRefreshStatus() {
    setRefreshing(true);
    try {
      const updated = await refreshProfile();
      if (updated?.status === ShopperVerificationStatus.APPROVED) {
        showToast(t('statusApprovedTitle'), 'success');
        router.replace('/');
      }
    } finally {
      setRefreshing(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!idDocumentUrl || !selfieUrl) {
      showToast(`${t('idDocLabel')} & ${t('selfieLabel')}`, 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const created = await shopperApi.submitOnboarding({
        ...(fullName.trim() ? { fullName: fullName.trim() } : {}),
        vehicleType,
        idDocumentUrl,
        selfieUrl,
      });
      setProfileState(created);
      await refreshProfile();
      showToast(t('statusPendingTitle'), 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('errorGeneric'), 'error');
    } finally {
      setSubmitting(false);
    }
  }

  const needsDocumentUpload =
    !profile ||
    profile.status === ShopperVerificationStatus.REJECTED ||
    (profile.status === ShopperVerificationStatus.PENDING &&
      (!profile.idDocumentUrl || !profile.selfieUrl));
  const showForm = needsDocumentUpload;

  return (
    <AppShell
      title={t('onboardingTitle')}
      hideBottomNav={profile?.status !== ShopperVerificationStatus.APPROVED}
      hideShiftToggle
      headerRight={
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={logout}
          title={t('logout')}
          className="h-9 px-2.5"
        >
          <LogOut className="h-3.5 w-3.5" />
        </Button>
      }
    >
      <div className="space-y-4">
        {/* APPROVED */}
        {profile?.status === ShopperVerificationStatus.APPROVED && (
          <Card padding="md" className="rounded-3xl border-brand-200">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-brand-200">
                  <CheckCircle2 className="h-7 w-7" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    {t('statusApprovedTitle')}
                  </h2>
                  <p className="text-xs font-medium text-slate-500">
                    {vehicleLabel(profile.vehicleType)} • {user.phone}
                  </p>
                </div>
              </div>
              <Badge variant={VERIFICATION_BADGE_VARIANT[profile.status]} size="md" dot>
                {verificationLabel(profile.status)}
              </Badge>
            </div>

            <Link href="/" className="mt-5 block">
              <Button
                variant="primary"
                size="xl"
                fullWidth
                className="h-14 font-extrabold"
              >
                {t('goToFeed')}
              </Button>
            </Link>
          </Card>
        )}

        {/* PENDING */}
        {profile?.status === ShopperVerificationStatus.PENDING && (
          <Card padding="md" className="rounded-3xl border-amber-200">
            <div className="flex items-start justify-between gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                <Clock className="h-7 w-7" />
              </div>
              <Badge
                variant={VERIFICATION_BADGE_VARIANT[profile.status]}
                size="md"
                dot
                pulse
              >
                {verificationLabel(profile.status)}
              </Badge>
            </div>

            <h2 className="mt-4 text-lg font-extrabold text-slate-900">
              {t('statusPendingTitle')}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              {t('statusPendingDesc')}
            </p>
            {profile.verificationNote && (
              <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-900">
                {profile.verificationNote}
              </div>
            )}

            <div className="mt-4 rounded-2xl border border-surface-border bg-surface-canvas p-3.5 text-xs text-slate-600">
              <div className="flex items-center justify-between py-1">
                <span>{t('phoneLabel')}:</span>
                <span className="font-mono font-bold text-slate-900">
                  {user.phone}
                </span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span>{t('vehicleTypeLabel')}:</span>
                <span className="font-bold text-slate-900">
                  {vehicleLabel(profile.vehicleType)}
                </span>
              </div>
            </div>

            {(profile.idDocumentUrl || profile.selfieUrl) && (
              <div className="mt-4 grid grid-cols-2 gap-3">
                {profile.idDocumentUrl && (
                  <ProtectedImage
                    src={profile.idDocumentUrl}
                    alt="ID"
                    resolveUrl={resolveAssetUrl}
                    getAccessToken={getStoredAccessToken}
                    className="h-28 w-full rounded-2xl"
                  />
                )}
                {profile.selfieUrl && (
                  <ProtectedImage
                    src={profile.selfieUrl}
                    alt="Selfie"
                    resolveUrl={resolveAssetUrl}
                    getAccessToken={getStoredAccessToken}
                    className="h-28 w-full rounded-2xl"
                  />
                )}
              </div>
            )}

            <div className="mt-5 flex gap-2.5">
              <Button
                type="button"
                variant="primary"
                size="lg"
                loading={refreshing}
                onClick={handleRefreshStatus}
                leftIcon={<RefreshCw className="h-4 w-4" />}
                className="h-12 flex-1 font-bold"
              >
                {t('refreshStatus')}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="lg"
                onClick={logout}
                leftIcon={<LogOut className="h-4 w-4" />}
                className="h-12 font-bold"
              >
                {t('logout')}
              </Button>
            </div>
          </Card>
        )}

        {/* SUSPENDED */}
        {profile?.status === ShopperVerificationStatus.SUSPENDED && (
          <Card padding="md" className="rounded-3xl border-rose-200">
            <div className="flex items-start justify-between gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
                <ShieldAlert className="h-7 w-7" />
              </div>
              <Badge variant={VERIFICATION_BADGE_VARIANT[profile.status]} size="md">
                {verificationLabel(profile.status)}
              </Badge>
            </div>

            <h2 className="mt-4 text-lg font-extrabold text-slate-900">
              {t('statusSuspendedTitle')}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              {t('statusSuspendedDesc')}
            </p>
            {profile.verificationNote && (
              <div className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-900">
                {profile.verificationNote}
              </div>
            )}

            <Button
              type="button"
              variant="secondary"
              size="lg"
              fullWidth
              loading={refreshing}
              onClick={handleRefreshStatus}
              leftIcon={<RefreshCw className="h-4 w-4" />}
              className="mt-5 h-12 font-bold"
            >
              {t('refreshStatus')}
            </Button>
          </Card>
        )}

        {/* REJECTED Banner */}
        {profile?.status === ShopperVerificationStatus.REJECTED && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <h3 className="text-sm font-extrabold text-rose-900">
                  {t('statusRejectedTitle')}
                </h3>
                <p className="mt-0.5 text-xs text-rose-800">
                  {profile.verificationNote || t('statusRejectedDesc')}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Onboarding Form (no profile yet or rejected) */}
        {showForm && (
          <Card padding="md" className="rounded-3xl">
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  {t('onboardingTitle')}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {t('onboardingSubtitle')}
                </p>
              </div>

              <Input
                label={t('fullNameLabel')}
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={t('fullNamePlaceholder')}
                required
                className="h-12 font-semibold"
              />

              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-700">
                  {t('vehicleTypeLabel')}
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {vehicles.map((v) => {
                    const Icon = v.icon;
                    const active = vehicleType === v.type;
                    return (
                      <button
                        key={v.type}
                        type="button"
                        onClick={() => setVehicleType(v.type)}
                        className={cn(
                          'flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl border-2 p-3 text-xs font-bold transition active:scale-[0.98] cursor-pointer',
                          active
                            ? 'border-brand-700 bg-brand-50 text-brand-800'
                            : 'border-surface-border bg-white text-slate-600 hover:border-stone-300',
                        )}
                      >
                        <Icon className="h-5 w-5" />
                        <span>{vehicleLabel(v.type)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  {t('idDocLabel')}
                </label>
                <FileUploadButton
                  bucket="documents"
                  capture="environment"
                  value={idDocumentUrl}
                  onChange={setIdDocumentUrl}
                  label={t('uploadPhoto')}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  {t('selfieLabel')}
                </label>
                <FileUploadButton
                  bucket="documents"
                  capture="user"
                  value={selfieUrl}
                  onChange={setSelfieUrl}
                  label={t('uploadPhoto')}
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                size="xl"
                fullWidth
                loading={submitting}
                disabled={!idDocumentUrl || !selfieUrl}
                className="h-14 font-extrabold shadow-sm"
              >
                {t('submitApplication')}
              </Button>
            </form>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
