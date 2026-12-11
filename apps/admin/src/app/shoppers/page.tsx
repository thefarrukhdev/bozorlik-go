'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  formatUzs,
  ShopperProfileDto,
  ShopperVerificationStatus,
} from '@bozorlik/shared';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Modal,
  ProtectedImage,
  Textarea,
  useToast,
  cn,
} from '@bozorlik/ui';
import {
  Ban,
  CheckCircle2,
  Eye,
  FileImage,
  Loader2,
  Phone,
  RefreshCw,
  Star,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { adminApi, getStoredAccessToken, resolveAssetUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  getErrorMessage,
  getShopperStatusMeta,
  getVehicleLabel,
} from '@/lib/format';
import { useI18n } from '@/lib/i18n';

type ShopperStatusTab = 'ALL' | ShopperVerificationStatus;

const TABS: ShopperStatusTab[] = [
  'ALL',
  ShopperVerificationStatus.PENDING,
  ShopperVerificationStatus.APPROVED,
  ShopperVerificationStatus.REJECTED,
  ShopperVerificationStatus.SUSPENDED,
];

export default function ShoppersPage() {
  const { locale, t } = useI18n();
  const { isAdmin } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [statusTab, setStatusTab] = useState<ShopperStatusTab>('ALL');
  const [selectedShopper, setSelectedShopper] = useState<ShopperProfileDto | null>(
    null,
  );
  const [adminNote, setAdminNote] = useState('');

  const shoppersQuery = useQuery({
    queryKey: ['admin', 'shoppers', statusTab],
    queryFn: () => adminApi.getShoppers(statusTab),
  });

  const filteredShoppers = useMemo(() => {
    const raw = shoppersQuery.data ?? [];
    if (statusTab === 'ALL') return raw;
    return raw.filter((s) => s.status === statusTab);
  }, [shoppersQuery.data, statusTab]);

  const verifyMutation = useMutation({
    mutationFn: (payload: {
      id: string;
      status: ShopperVerificationStatus;
      note?: string;
    }) =>
      adminApi.verifyShopper(payload.id, {
        status: payload.status,
        note: payload.note,
      }),
    onSuccess: (updated) => {
      toast.success(t('actionSuccess'));
      setSelectedShopper(updated);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'shoppers'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  function openInspector(shopper: ShopperProfileDto) {
    setSelectedShopper(shopper);
    setAdminNote(shopper.verificationNote ?? '');
  }

  const selectedStatusMeta = selectedShopper
    ? getShopperStatusMeta(selectedShopper.status, locale)
    : null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-stone-900 sm:text-2xl">
            {t('shoppersTitle')}
          </h1>
          <p className="mt-0.5 text-xs text-stone-500 sm:text-sm">
            {t('shoppersSubtitle')}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void shoppersQuery.refetch()}
          leftIcon={
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                shoppersQuery.isFetching ? 'animate-spin text-brand-700' : ''
              }`}
            />
          }
        >
          {t('refresh')}
        </Button>
      </div>

      {/* Status Filter Tabs */}
      <Card padding="sm" className="flex flex-wrap gap-1.5">
        {TABS.map((tab) => {
          const active = statusTab === tab;
          const label =
            tab === 'ALL' ? t('all') : getShopperStatusMeta(tab, locale).label;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusTab(tab)}
              className={cn(
                'rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                active
                  ? 'border-brand-700 bg-brand-700 text-white shadow-xs'
                  : 'border-surface-border bg-surface-canvas text-stone-600 hover:bg-surface-muted hover:text-stone-900',
              )}
            >
              {label}
            </button>
          );
        })}
      </Card>

      {/* Shoppers Table */}
      <Card className="overflow-hidden">
        {shoppersQuery.isLoading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-xs text-stone-400">
            <Loader2 className="h-5 w-5 animate-spin text-brand-700" />
            <span>{t('loading')}</span>
          </div>
        ) : shoppersQuery.isError ? (
          <div className="bg-rose-50 p-4 text-xs text-rose-700">
            {getErrorMessage(shoppersQuery.error, t('errorLoad'))}
          </div>
        ) : filteredShoppers.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title={t('noData')}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-surface-border bg-surface-canvas text-stone-500">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">{t('shopperNameCol')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('statusCol')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('vehicleCol')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('ratingCol')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('ordersCountCol')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('balanceCol')}</th>
                  <th className="px-4 py-2.5 text-right font-semibold" />
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {filteredShoppers.map((shopper) => {
                  const statusMeta = getShopperStatusMeta(shopper.status, locale);
                  return (
                    <tr
                      key={shopper.id}
                      onClick={() => openInspector(shopper)}
                      className="cursor-pointer transition-colors hover:bg-surface-canvas/70"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                              shopper.isOnline
                                ? 'bg-emerald-500 ring-4 ring-emerald-100'
                                : 'bg-stone-300'
                            }`}
                            title={shopper.isOnline ? 'Online' : 'Offline'}
                          />
                          <div>
                            <div className="font-bold text-stone-900">
                              {shopper.user?.fullName || '—'}
                            </div>
                            <div className="font-mono text-[11px] text-stone-500">
                              {shopper.user?.phone || shopper.userId}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <Badge variant={statusMeta.variant} dot>
                          {statusMeta.label}
                        </Badge>
                      </td>
                      <td className="px-3 py-3 text-stone-700">
                        {getVehicleLabel(shopper.vehicleType, locale)}
                      </td>
                      <td className="px-3 py-3 tabular-nums">
                        <span className="inline-flex items-center gap-1 font-bold text-stone-900">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                          {shopper.ratingAvg.toFixed(1)}
                        </span>
                        <span className="ml-1 text-stone-400">
                          ({shopper.ratingCount})
                        </span>
                      </td>
                      <td className="px-3 py-3 font-semibold text-stone-800 tabular-nums">
                        {shopper.completedOrdersCount}
                      </td>
                      <td className="px-3 py-3 font-bold text-stone-900 tabular-nums">
                        {formatUzs(shopper.balance, locale)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          leftIcon={<Eye className="h-3.5 w-3.5" />}
                          onClick={(e) => {
                            e.stopPropagation();
                            openInspector(shopper);
                          }}
                        >
                          {t('inspectShopperBtn')}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Shopper Verification Inspection Modal */}
      <Modal
        open={Boolean(selectedShopper)}
        onClose={() => setSelectedShopper(null)}
        title={
          <span className="inline-flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-brand-700" />
            <span>{t('shopperDrawerTitle')}</span>
          </span>
        }
        subtitle={
          selectedShopper
            ? `${selectedShopper.user?.fullName || '—'} · ${
                selectedShopper.user?.phone || selectedShopper.userId
              }`
            : undefined
        }
        maxWidth="2xl"
        footer={
          selectedShopper ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="emerald"
                size="sm"
                disabled={!isAdmin || verifyMutation.isPending}
                loading={verifyMutation.isPending}
                leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                onClick={() =>
                  verifyMutation.mutate({
                    id: selectedShopper.id,
                    status: ShopperVerificationStatus.APPROVED,
                    note: adminNote.trim() || undefined,
                  })
                }
              >
                {t('approveBtn')}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!isAdmin || verifyMutation.isPending}
                leftIcon={<XCircle className="h-3.5 w-3.5" />}
                className="border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100"
                onClick={() =>
                  verifyMutation.mutate({
                    id: selectedShopper.id,
                    status: ShopperVerificationStatus.REJECTED,
                    note: adminNote.trim() || undefined,
                  })
                }
              >
                {t('rejectBtn')}
              </Button>

              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={!isAdmin || verifyMutation.isPending}
                leftIcon={<Ban className="h-3.5 w-3.5" />}
                onClick={() =>
                  verifyMutation.mutate({
                    id: selectedShopper.id,
                    status: ShopperVerificationStatus.SUSPENDED,
                    note: adminNote.trim() || undefined,
                  })
                }
              >
                {t('suspendBtn')}
              </Button>
            </div>
          ) : null
        }
      >
        {selectedShopper ? (
          <div className="space-y-4">
            {/* Profile Summary Card */}
            <Card padding="md" className="space-y-3 bg-surface-canvas/50">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-base font-extrabold text-stone-900">
                    {selectedShopper.user?.fullName || '—'}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 font-mono text-xs text-stone-500">
                    <Phone className="h-3.5 w-3.5" />
                    <span>
                      {selectedShopper.user?.phone || selectedShopper.userId}
                    </span>
                  </div>
                </div>
                {selectedStatusMeta ? (
                  <Badge variant={selectedStatusMeta.variant} size="md" dot>
                    {selectedStatusMeta.label}
                  </Badge>
                ) : null}
              </div>

              <div className="grid grid-cols-2 gap-2.5 border-t border-surface-border pt-3 text-xs sm:grid-cols-4">
                <div className="rounded-xl border border-surface-border bg-white p-2.5">
                  <div className="text-stone-500">{t('vehicleCol')}</div>
                  <div className="mt-0.5 font-bold text-stone-900">
                    {getVehicleLabel(selectedShopper.vehicleType, locale)}
                  </div>
                </div>
                <div className="rounded-xl border border-surface-border bg-white p-2.5">
                  <div className="text-stone-500">{t('ratingCol')}</div>
                  <div className="mt-0.5 font-bold text-stone-900 tabular-nums">
                    ★ {selectedShopper.ratingAvg.toFixed(1)} (
                    {selectedShopper.ratingCount})
                  </div>
                </div>
                <div className="rounded-xl border border-surface-border bg-white p-2.5">
                  <div className="text-stone-500">{t('ordersCountCol')}</div>
                  <div className="mt-0.5 font-bold text-stone-900 tabular-nums">
                    {selectedShopper.completedOrdersCount}
                  </div>
                </div>
                <div className="rounded-xl border border-surface-border bg-white p-2.5">
                  <div className="text-stone-500">{t('balanceCol')}</div>
                  <div className="mt-0.5 font-bold text-stone-900 tabular-nums">
                    {formatUzs(selectedShopper.balance, locale)}
                  </div>
                </div>
              </div>
            </Card>

            {/* Secure Document Inspection */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Card className="overflow-hidden">
                <CardHeader className="bg-surface-canvas py-2.5">
                  <CardTitle className="text-xs font-bold text-stone-700">
                    {t('idDocumentLabel')}
                  </CardTitle>
                  {selectedShopper.idDocumentUrl ? (
                    <Badge variant="neutral">{t('zoomHint')}</Badge>
                  ) : null}
                </CardHeader>
                <CardContent className="p-3">
                  <ProtectedImage
                    src={selectedShopper.idDocumentUrl}
                    alt="Shopper ID document"
                    resolveUrl={resolveAssetUrl}
                    getAccessToken={getStoredAccessToken}
                    enableLightbox
                    className="h-52 w-full bg-surface-muted"
                    fallback={
                      <div className="flex h-52 w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-surface-border bg-surface-canvas p-4 text-stone-400">
                        <FileImage className="h-5 w-5" />
                        <span className="text-xs font-medium">
                          {t('noDocumentUploaded')}
                        </span>
                      </div>
                    }
                  />
                </CardContent>
              </Card>

              <Card className="overflow-hidden">
                <CardHeader className="bg-surface-canvas py-2.5">
                  <CardTitle className="text-xs font-bold text-stone-700">
                    {t('selfieLabel')}
                  </CardTitle>
                  {selectedShopper.selfieUrl ? (
                    <Badge variant="neutral">{t('zoomHint')}</Badge>
                  ) : null}
                </CardHeader>
                <CardContent className="p-3">
                  <ProtectedImage
                    src={selectedShopper.selfieUrl}
                    alt="Shopper selfie"
                    resolveUrl={resolveAssetUrl}
                    getAccessToken={getStoredAccessToken}
                    enableLightbox
                    className="h-52 w-full bg-surface-muted"
                    fallback={
                      <div className="flex h-52 w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-surface-border bg-surface-canvas p-4 text-stone-400">
                        <FileImage className="h-5 w-5" />
                        <span className="text-xs font-medium">
                          {t('noDocumentUploaded')}
                        </span>
                      </div>
                    }
                  />
                </CardContent>
              </Card>
            </div>

            {/* Verification Note */}
            <Card padding="md" className="space-y-3">
              {!isAdmin ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                  {t('operatorVerifyReadOnly')}
                </div>
              ) : null}
              <Textarea
                label={t('verificationNoteLabel')}
                rows={3}
                disabled={!isAdmin}
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder={t('verificationNotePlaceholder')}
              />
            </Card>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
