'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ALLOWED_ORDER_TRANSITIONS,
  calculatePriceVariancePercent,
  formatUzs,
  ORDER_STATUS_LABELS,
  OrderStatus,
  ShopperVerificationStatus,
  SUBSTITUTION_POLICY_LABELS,
  UNIT_LABELS,
} from '@bozorlik/shared';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  OrderChatPanel,
  OrderStatusBadge,
  OrderTimeline,
  ProtectedImage,
  Select,
  useToast,
} from '@bozorlik/ui';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CreditCard,
  KeyRound,
  Loader2,
  MapPin,
  Phone,
  Receipt,
  ShieldAlert,
  Store,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { adminApi, getStoredAccessToken, resolveAssetUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  formatDateTime,
  getErrorMessage,
  getItemStatusMeta,
  getPaymentMethodLabel,
  getPaymentStatusMeta,
  getVehicleLabel,
} from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useDispatchSocket } from '@/lib/socket';

interface OrderInspectorProps {
  orderId: string;
}

export function OrderInspector({ orderId }: OrderInspectorProps) {
  const { locale, t } = useI18n();
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { joinOrderRoom, leaveOrderRoom } = useDispatchSocket();

  const [selectedShopperId, setSelectedShopperId] = useState('');
  const [overrideStatus, setOverrideStatus] = useState<OrderStatus | ''>('');
  const [statusReason, setStatusReason] = useState('');

  useEffect(() => {
    joinOrderRoom(orderId);
    return () => {
      leaveOrderRoom(orderId);
    };
  }, [orderId, joinOrderRoom, leaveOrderRoom]);

  const orderQuery = useQuery({
    queryKey: ['admin', 'order', orderId],
    queryFn: () => adminApi.getOrderDetail(orderId),
    refetchInterval: 15_000,
  });

  const approvedShoppersQuery = useQuery({
    queryKey: ['admin', 'shoppers', ShopperVerificationStatus.APPROVED],
    queryFn: () => adminApi.getShoppers(ShopperVerificationStatus.APPROVED),
  });

  const order = orderQuery.data;

  useEffect(() => {
    if (order?.shopperId) {
      setSelectedShopperId(order.shopperId);
    } else {
      setSelectedShopperId('');
    }
  }, [order?.shopperId]);

  const sortedShoppers = useMemo(() => {
    const list = approvedShoppersQuery.data ?? [];
    return [...list].sort((a, b) => {
      if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
      return b.ratingAvg - a.ratingAvg;
    });
  }, [approvedShoppersQuery.data]);

  const invalidateOrderQueries = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'order', orderId] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
  };

  const assignMutation = useMutation({
    mutationFn: (shopperId: string) => adminApi.assignShopper(orderId, shopperId),
    onSuccess: () => {
      toast.success(t('actionSuccess'));
      invalidateOrderQueries();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const statusMutation = useMutation({
    mutationFn: (payload: { status: OrderStatus; reason?: string }) =>
      adminApi.updateOrderStatus(orderId, payload),
    onSuccess: () => {
      toast.success(t('actionSuccess'));
      setStatusReason('');
      setOverrideStatus('');
      invalidateOrderQueries();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const chatMutation = useMutation({
    mutationFn: ({ message, imageUrl }: { message: string; imageUrl?: string }) =>
      adminApi.sendOrderMessage(orderId, message, imageUrl),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'order', orderId] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (orderQuery.isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-20 text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-brand-700" />
        <span className="text-sm font-medium">{t('loading')}</span>
      </div>
    );
  }

  if (orderQuery.isError || !order) {
    return (
      <Card padding="md" className="border-rose-200 bg-rose-50 text-sm text-rose-700">
        {getErrorMessage(orderQuery.error, t('errorLoad'))}
      </Card>
    );
  }

  const variancePercent =
    order.priceVariancePercent !== null && order.priceVariancePercent !== undefined
      ? order.priceVariancePercent
      : order.actualItemsTotal !== null
        ? calculatePriceVariancePercent(
            order.estimatedItemsTotal,
            order.actualItemsTotal,
          )
        : null;

  const allowedNextStatuses = ALLOWED_ORDER_TRANSITIONS[order.status] ?? [];
  const canAssignShopper =
    order.status === OrderStatus.SEARCHING_SHOPPER ||
    order.status === OrderStatus.ASSIGNED ||
    order.status === OrderStatus.AT_STORE ||
    order.status === OrderStatus.PICKING;
  const canMarkDisputed = allowedNextStatuses.includes(OrderStatus.DISPUTED);
  const canCancel = allowedNextStatuses.includes(OrderStatus.CANCELLED);
  const paymentStatusMeta = getPaymentStatusMeta(order.paymentStatus, locale);

  return (
    <div className="space-y-5">
      {/* Top Order Metadata + Timeline */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-lg font-extrabold text-slate-900">
                #{order.orderNumber}
              </span>
              <OrderStatusBadge status={order.status} locale={locale} size="md" />
              {order.requiresPriceApproval ? (
                <Badge variant="warning" size="md" dot pulse>
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>{t('priceApprovalAlert')}</span>
                </Badge>
              ) : null}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                {formatDateTime(order.createdAt, locale)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CreditCard className="h-3.5 w-3.5 text-slate-400" />
                <span>{getPaymentMethodLabel(order.paymentMethod, locale)}</span>
                <Badge variant={paymentStatusMeta.variant}>
                  {paymentStatusMeta.label}
                </Badge>
              </span>
              <span>
                {t('scheduledSlot')}:{' '}
                <strong className="text-slate-700">
                  {order.scheduledSlot || t('asapSlot')}
                </strong>
              </span>
            </div>
          </div>

          {order.deliveryPin ? (
            <div className="flex items-center gap-2 rounded-xl bg-brand-900 px-3.5 py-2 text-xs text-white shadow-xs">
              <KeyRound className="h-3.5 w-3.5 text-brand-500" />
              <span className="text-emerald-200/80">{t('deliveryPin')}:</span>
              <span className="font-mono text-sm font-extrabold tracking-widest text-brand-200">
                {order.deliveryPin}
              </span>
            </div>
          ) : null}
        </div>

        <div className="border-t border-surface-border pt-4">
          <OrderTimeline status={order.status} locale={locale} />
        </div>

        {order.cancelReason ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
            <strong>Cancel / Dispute Note:</strong> {order.cancelReason}
          </div>
        ) : null}
      </Card>

      {/* Customer, Branch & Shopper Grid */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Customer & Address */}
        <Card padding="md" className="space-y-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {t('inspectorCustomer')}
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900">
              {order.customer.fullName || '—'}
            </div>
            <div className="mt-1 flex items-center gap-1.5 font-mono text-xs text-slate-600">
              <Phone className="h-3.5 w-3.5 text-slate-400" />
              <span>{order.customer.phone}</span>
            </div>
          </div>
          <div className="space-y-1.5 border-t border-surface-border pt-3 text-xs text-slate-600">
            <div className="flex items-start gap-1.5">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-700" />
              <div>
                <span className="font-semibold text-slate-800">
                  {order.addressSnapshot.label}:{' '}
                </span>
                <span>{order.addressSnapshot.addressText}</span>
              </div>
            </div>
            {(order.addressSnapshot.entrance ||
              order.addressSnapshot.floor ||
              order.addressSnapshot.apartment) ? (
              <div className="pl-5 text-[11px] text-slate-500">
                {[
                  order.addressSnapshot.entrance &&
                    `Pod'ezd: ${order.addressSnapshot.entrance}`,
                  order.addressSnapshot.floor &&
                    `Qavat: ${order.addressSnapshot.floor}`,
                  order.addressSnapshot.apartment &&
                    `Kv: ${order.addressSnapshot.apartment}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            ) : null}
            {order.addressSnapshot.comment ? (
              <div className="pl-5 text-[11px] italic text-slate-500">
                &ldquo;{order.addressSnapshot.comment}&rdquo;
              </div>
            ) : null}
            <div className="pl-5 font-mono text-[11px] text-slate-400">
              {order.addressSnapshot.lat.toFixed(5)},{' '}
              {order.addressSnapshot.lng.toFixed(5)} · {order.distanceKm} km
            </div>
          </div>
        </Card>

        {/* Store Branch */}
        <Card padding="md" className="space-y-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {t('inspectorBranch')}
          </div>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <Store className="h-4 w-4" />
            </div>
            <div className="text-sm font-bold text-slate-900">
              {order.chainName} — {order.branchName}
            </div>
          </div>
          {order.branch ? (
            <div className="space-y-1 text-xs text-slate-600">
              <p>{order.branch.addressText}</p>
              <p className="font-mono text-[11px] text-slate-400">
                {order.branch.workingHours} · {order.branch.lat.toFixed(5)},{' '}
                {order.branch.lng.toFixed(5)}
              </p>
            </div>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-surface-border pt-3 text-xs text-slate-500">
            <span>{t('itemPolicyCol')}:</span>
            <Badge variant="neutral">
              {SUBSTITUTION_POLICY_LABELS[order.substitutionPolicy]?.[locale] ??
                order.substitutionPolicy}
            </Badge>
          </div>
        </Card>

        {/* Shopper Assign / Reassign */}
        <Card padding="md" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {t('inspectorShopper')}
            </div>
            {order.shopper ? (
              <Badge variant="brand">
                <UserCheck className="h-3 w-3" />
                <span>
                  {order.shopper.ratingAvg !== undefined
                    ? `★ ${order.shopper.ratingAvg.toFixed(1)}`
                    : 'Assigned'}
                </span>
              </Badge>
            ) : null}
          </div>

          {order.shopper ? (
            <div className="space-y-0.5 text-xs">
              <div className="text-sm font-bold text-slate-900">
                {order.shopper.fullName || order.shopper.phone}
              </div>
              <div className="font-mono text-slate-600">{order.shopper.phone}</div>
              {order.shopper.vehicleType ? (
                <div className="text-slate-500">
                  {getVehicleLabel(order.shopper.vehicleType, locale)}
                </div>
              ) : null}
            </div>
          ) : (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
              {t('unassigned')}
            </div>
          )}

          <div className="space-y-2 border-t border-surface-border pt-3">
            <Select
              value={selectedShopperId}
              disabled={!canAssignShopper}
              onChange={(e) => setSelectedShopperId(e.target.value)}
              className="py-2 text-xs"
            >
              <option value="">{t('inspectorSelectShopper')}</option>
              {sortedShoppers.map((sp) => (
                <option key={sp.userId} value={sp.userId}>
                  [{sp.isOnline ? t('onlineTag') : t('offlineTag')}] {sp.user?.fullName || sp.user?.phone || sp.userId} (★ {sp.ratingAvg.toFixed(1)} · {sp.vehicleType})
                </option>
              ))}
            </Select>
            <Button
              type="button"
              variant="primary"
              size="sm"
              fullWidth
              disabled={!canAssignShopper || !selectedShopperId}
              loading={assignMutation.isPending}
              onClick={() => assignMutation.mutate(selectedShopperId)}
            >
              {order.shopperId ? t('reassignBtn') : t('assignBtn')}
            </Button>
          </div>
        </Card>
      </div>

      {/* Financials & Price Variance */}
      <Card>
        <CardHeader className="py-3.5">
          <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t('inspectorFinancials')}
          </CardTitle>
          {variancePercent !== null ? (
            <Badge
              variant={
                Math.abs(variancePercent) > 15
                  ? 'danger'
                  : variancePercent > 0
                    ? 'warning'
                    : 'success'
              }
              className="tabular-nums"
            >
              {t('priceVariance')}: {variancePercent > 0 ? '+' : ''}
              {variancePercent.toFixed(2)}%
            </Badge>
          ) : null}
        </CardHeader>
        <CardContent className="p-4">
          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-xl border border-surface-border bg-surface-canvas p-3">
              <div className="text-slate-500">{t('estimatedItems')}</div>
              <div className="mt-1 font-bold text-slate-900 tabular-nums">
                {formatUzs(order.estimatedItemsTotal, locale)}
              </div>
            </div>
            <div className="rounded-xl border border-surface-border bg-surface-canvas p-3">
              <div className="text-slate-500">{t('actualItems')}</div>
              <div className="mt-1 font-bold text-slate-900 tabular-nums">
                {order.actualItemsTotal !== null
                  ? formatUzs(order.actualItemsTotal, locale)
                  : '—'}
              </div>
            </div>
            <div className="rounded-xl border border-surface-border bg-surface-canvas p-3">
              <div className="text-slate-500">{t('serviceFee')}</div>
              <div className="mt-1 font-bold text-slate-900 tabular-nums">
                {formatUzs(order.serviceFee, locale)}
              </div>
            </div>
            <div className="rounded-xl border border-surface-border bg-surface-canvas p-3">
              <div className="text-slate-500">{t('deliveryFee')}</div>
              <div className="mt-1 font-bold text-slate-900 tabular-nums">
                {formatUzs(order.deliveryFee, locale)}
              </div>
            </div>
            <div className="rounded-xl border border-brand-200 bg-brand-50/70 p-3">
              <div className="font-medium text-brand-700">{t('finalTotal')}</div>
              <div className="mt-1 font-extrabold text-brand-900 tabular-nums">
                {formatUzs(order.finalTotal ?? order.estimatedTotal, locale)}
              </div>
              {order.finalTotal !== null ? (
                <div className="mt-0.5 text-[10px] text-slate-500 tabular-nums">
                  Est: {formatUzs(order.estimatedTotal, locale)}
                </div>
              ) : null}
            </div>
            <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3">
              <div className="font-medium text-sky-700">{t('shopperEarning')}</div>
              <div className="mt-1 font-extrabold text-sky-900 tabular-nums">
                {formatUzs(order.shopperEarning, locale)}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Items Table */}
      <Card className="overflow-hidden">
        <CardHeader className="py-3.5">
          <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t('inspectorItems')} ({order.items.length})
          </CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-surface-border bg-surface-canvas text-slate-500">
              <tr>
                <th className="px-4 py-2.5 font-semibold">{t('itemNameCol')}</th>
                <th className="px-3 py-2.5 font-semibold">{t('itemQtyCol')}</th>
                <th className="px-3 py-2.5 font-semibold">{t('itemPriceCol')}</th>
                <th className="px-3 py-2.5 font-semibold">{t('itemStatusCol')}</th>
                <th className="px-4 py-2.5 font-semibold">{t('itemPolicyCol')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {order.items.map((item) => {
                const unitLabel = UNIT_LABELS[item.unit]?.[locale] ?? item.unit;
                const itemMeta = getItemStatusMeta(item.status, locale);
                return (
                  <tr
                    key={item.id}
                    className="align-top transition-colors hover:bg-surface-canvas/70"
                  >
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5 font-semibold text-slate-900">
                        <span>{item.nameSnapshot}</span>
                        {!item.productId ? (
                          <Badge variant="accent">{t('customItemTag')}</Badge>
                        ) : null}
                      </div>
                      {item.note ? (
                        <div className="mt-0.5 text-[11px] italic text-slate-500">
                          {item.note}
                        </div>
                      ) : null}
                      {item.replacementName ? (
                        <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] text-sky-900">
                          <span>
                            <strong>{t('replacementTag')}</strong> {item.replacementName}
                            {item.replacementPrice !== null &&
                              ` (${formatUzs(item.replacementPrice, locale)})`}
                          </span>
                        </div>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 tabular-nums">
                      <span className="font-medium text-slate-700">
                        {item.requestedQty} {unitLabel}
                      </span>
                      <span className="text-slate-400"> / </span>
                      <span className="font-bold text-slate-900">
                        {item.actualQty !== null ? `${item.actualQty} ${unitLabel}` : '—'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 tabular-nums">
                      <div className="text-slate-600">
                        {formatUzs(item.estimatedUnitPrice, locale)}
                      </div>
                      {item.actualUnitPrice !== null ? (
                        <div className="font-bold text-slate-900">
                          {formatUzs(item.actualUnitPrice, locale)}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-3 py-3">
                      <Badge variant={itemMeta.variant}>{itemMeta.label}</Badge>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {SUBSTITUTION_POLICY_LABELS[item.substitutionPolicy]?.[locale] ??
                        item.substitutionPolicy}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Receipt Image & Customer-Shopper Chat */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Receipt Preview */}
        <Card className="flex flex-col overflow-hidden">
          <CardHeader className="bg-surface-canvas py-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600">
              <Receipt className="h-4 w-4 text-brand-700" />
              <span>{t('inspectorReceipt')}</span>
            </div>
            {order.receiptImageUrl ? (
              <Badge variant="neutral">{t('zoomHint')}</Badge>
            ) : null}
          </CardHeader>
          <CardContent className="p-4">
            <ProtectedImage
              src={order.receiptImageUrl}
              alt={`Receipt ${order.orderNumber}`}
              resolveUrl={resolveAssetUrl}
              getAccessToken={getStoredAccessToken}
              enableLightbox
              className="h-72 w-full bg-surface-muted"
              imgClassName="object-contain"
              fallback={
                <div className="flex h-72 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-surface-border bg-surface-canvas p-6 text-slate-400">
                  <Receipt className="h-6 w-6" />
                  <span className="text-xs font-medium">{t('noReceipt')}</span>
                </div>
              }
            />
          </CardContent>
        </Card>

        {/* Chat Log */}
        <OrderChatPanel
          messages={order.messages}
          currentUserId={user?.id ?? ''}
          locale={locale}
          title={`${t('inspectorChat')} (${order.messages.length})`}
          resolveAssetUrl={resolveAssetUrl}
          getAccessToken={getStoredAccessToken}
          heightClassName="h-72"
          onSendMessage={(message, imageUrl) =>
            chatMutation.mutateAsync({ message, imageUrl })
          }
          onUploadImage={async (file) => {
            const res = await adminApi.uploadFile(file, 'chat');
            return res.url;
          }}
        />
      </div>

      {/* Dispatcher Status Override / Dispute / Cancel Controls */}
      <Card>
        <CardHeader className="py-3.5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600">
            <ShieldAlert className="h-4 w-4 text-accent-600" />
            <span>{t('inspectorActions')}</span>
          </div>
        </CardHeader>
        <CardContent className="space-y-3.5 p-4">
          <Input
            type="text"
            value={statusReason}
            onChange={(e) => setStatusReason(e.target.value)}
            placeholder={t('statusReasonPlaceholder')}
            className="py-2 text-xs"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {order.status === OrderStatus.DISPUTED ? (
                <>
                  <Button
                    type="button"
                    variant="emerald"
                    size="sm"
                    disabled={statusMutation.isPending}
                    loading={statusMutation.isPending}
                    leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                    onClick={() =>
                      statusMutation.mutate({
                        status: OrderStatus.DELIVERED,
                        reason: statusReason.trim() || undefined,
                      })
                    }
                  >
                    {t('resolveDeliveredBtn')}
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    disabled={statusMutation.isPending}
                    loading={statusMutation.isPending}
                    leftIcon={<XCircle className="h-3.5 w-3.5" />}
                    onClick={() =>
                      statusMutation.mutate({
                        status: OrderStatus.CANCELLED,
                        reason: statusReason.trim() || undefined,
                      })
                    }
                  >
                    {t('resolveCancelBtn')}
                  </Button>
                </>
              ) : (
                <>
                  {canMarkDisputed ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={statusMutation.isPending}
                      leftIcon={<AlertTriangle className="h-3.5 w-3.5" />}
                      className="border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                      onClick={() =>
                        statusMutation.mutate({
                          status: OrderStatus.DISPUTED,
                          reason: statusReason.trim() || undefined,
                        })
                      }
                    >
                      {t('markDisputedBtn')}
                    </Button>
                  ) : null}
                  {canCancel && order.status !== OrderStatus.CANCELLED ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={statusMutation.isPending}
                      leftIcon={<XCircle className="h-3.5 w-3.5" />}
                      className="border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100"
                      onClick={() =>
                        statusMutation.mutate({
                          status: OrderStatus.CANCELLED,
                          reason: statusReason.trim() || undefined,
                        })
                      }
                    >
                      {t('cancelOrderBtn')}
                    </Button>
                  ) : null}
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500">
                {t('overrideStatusLabel')}
              </span>
              <div className="w-56">
                <Select
                  value={overrideStatus}
                  disabled={allowedNextStatuses.length === 0}
                  onChange={(e) =>
                    setOverrideStatus(e.target.value as OrderStatus | '')
                  }
                  className="py-1.5 text-xs"
                >
                  <option value="">—</option>
                  {allowedNextStatuses.map((s) => (
                    <option key={s} value={s}>
                      {ORDER_STATUS_LABELS[s]?.[locale] ?? s} ({s})
                    </option>
                  ))}
                </Select>
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={!overrideStatus}
                loading={statusMutation.isPending}
                onClick={() => {
                  if (!overrideStatus) return;
                  statusMutation.mutate({
                    status: overrideStatus,
                    reason: statusReason.trim() || undefined,
                  });
                }}
              >
                {t('applyStatusBtn')}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
