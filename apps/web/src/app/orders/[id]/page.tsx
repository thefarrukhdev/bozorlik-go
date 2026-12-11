'use client';

import {
  ITEM_STATUS_LABELS,
  OrderItemStatus,
  OrderStatus,
  PaymentMethod,
  UNIT_LABELS,
  VehicleType,
  formatUzs,
  isOrderActive,
  isOrderCancellableByCustomer,
} from '@bozorlik/shared';
import {
  Badge,
  Button,
  Card,
  CardSkeleton,
  EmptyState,
  Modal,
  OrderChatPanel,
  OrderStatusBadge,
  OrderTimeline,
  ProtectedImage,
  Textarea,
  cn,
  useToast,
} from '@bozorlik/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Bike,
  Car,
  Check,
  Clock,
  Footprints,
  KeyRound,
  Loader2,
  MapPin,
  Package,
  Phone,
  Receipt,
  Sparkles,
  Star,
  Store,
  User,
  X,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import React, { useEffect, useMemo, useState } from 'react';
import {
  cancelOrder,
  decideSubstitution,
  getAccessToken,
  getOrderById,
  rateOrder,
  resolveAssetUrl,
  sendOrderMessage,
  uploadFile,
} from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { SOCKET_EVENTS, getSocket } from '@/lib/socket';

function VehicleIcon({ type }: { type?: VehicleType }) {
  switch (type) {
    case VehicleType.BICYCLE:
    case VehicleType.SCOOTER:
      return <Bike className="h-4 w-4" />;
    case VehicleType.CAR:
      return <Car className="h-4 w-4" />;
    default:
      return <Footprints className="h-4 w-4" />;
  }
}

export default function OrderTrackingPage() {
  const params = useParams<{ id: string }>();
  const orderId = params?.id;
  const queryClient = useQueryClient();
  const { locale, t } = useI18n();
  const { user, isAuthenticated, openLoginModal } = useAuth();
  const toast = useToast();

  const [socketConnected, setSocketConnected] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [ratingValue, setRatingValue] = useState<number>(5);
  const [ratingReview, setRatingReview] = useState<string>('');

  const {
    data: order,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => getOrderById(orderId),
    enabled: Boolean(orderId) && isAuthenticated,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status && isOrderActive(status) ? 15_000 : false;
    },
  });

  useEffect(() => {
    if (!orderId || !isAuthenticated) return;
    const socket = getSocket();
    if (!socket) return;

    const joinRoom = () => {
      setSocketConnected(true);
      socket.emit(SOCKET_EVENTS.JOIN_ORDER_ROOM, { orderId });
    };

    const handleDisconnect = () => {
      setSocketConnected(false);
    };

    const handleOrderRefresh = () => {
      queryClient.invalidateQueries({ queryKey: ['order', orderId] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    };

    if (socket.connected) {
      joinRoom();
    }

    socket.on('connect', joinRoom);
    socket.on('disconnect', handleDisconnect);
    socket.on(SOCKET_EVENTS.ORDER_UPDATED, handleOrderRefresh);
    socket.on(SOCKET_EVENTS.ORDER_ITEM_UPDATED, handleOrderRefresh);
    socket.on(SOCKET_EVENTS.CHAT_MESSAGE, handleOrderRefresh);

    return () => {
      socket.emit(SOCKET_EVENTS.LEAVE_ORDER_ROOM, { orderId });
      socket.off('connect', joinRoom);
      socket.off('disconnect', handleDisconnect);
      socket.off(SOCKET_EVENTS.ORDER_UPDATED, handleOrderRefresh);
      socket.off(SOCKET_EVENTS.ORDER_ITEM_UPDATED, handleOrderRefresh);
      socket.off(SOCKET_EVENTS.CHAT_MESSAGE, handleOrderRefresh);
    };
  }, [orderId, isAuthenticated, queryClient]);

  const substitutionMutation = useMutation({
    mutationFn: ({
      itemId,
      approve,
    }: {
      itemId: string;
      approve: boolean;
    }) => decideSubstitution(orderId, itemId, approve),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['order', orderId] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t.common.error);
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (reason?: string) => cancelOrder(orderId, reason),
    onSuccess: () => {
      setIsCancelModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['order', orderId] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t.common.error);
    },
  });

  const sendMessageMutation = useMutation({
    mutationFn: (payload: { message?: string; imageUrl?: string }) =>
      sendOrderMessage(orderId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['order', orderId] });
    },
  });

  const ratingMutation = useMutation({
    mutationFn: (payload: { rating: number; review?: string }) =>
      rateOrder(orderId, payload),
    onSuccess: () => {
      toast.success(t.tracking.ratingSubmitted);
      queryClient.invalidateQueries({ queryKey: ['order', orderId] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t.common.error);
    },
  });

  const pendingSubstitutions = useMemo(
    () =>
      order?.items.filter(
        (i) => i.status === OrderItemStatus.SUBSTITUTION_PROPOSED,
      ) ?? [],
    [order?.items],
  );

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <EmptyState
          title={t.orders.loginPromptTitle}
          description={t.orders.loginPromptDesc}
          action={
            <Button
              variant="primary"
              size="lg"
              onClick={() => openLoginModal()}
            >
              {t.nav.login}
            </Button>
          }
        />
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-8 sm:px-6">
        <CardSkeleton rows={3} />
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <CardSkeleton rows={5} />
          </div>
          <div className="lg:col-span-5">
            <CardSkeleton rows={5} />
          </div>
        </div>
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <EmptyState
          title={t.tracking.orderNotFound}
          action={
            <Link href="/orders">
              <Button
                variant="outline"
                size="md"
                leftIcon={<ArrowLeft className="h-4 w-4" />}
              >
                {t.tracking.backToOrders}
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  const showPinProminent =
    Boolean(order.deliveryPin) &&
    (order.status === OrderStatus.ON_THE_WAY ||
      order.status === OrderStatus.CHECKOUT_CONFIRMED);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Top Bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/orders"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition hover:text-brand-700"
        >
          <ArrowLeft className="h-4 w-4" />
          {t.tracking.backToOrders}
        </Link>

        <div className="flex items-center gap-2">
          <Badge
            variant={socketConnected ? 'brand' : 'neutral'}
            size="md"
            dot
            pulse={socketConnected}
          >
            {socketConnected
              ? t.tracking.liveConnected
              : t.tracking.liveConnecting}
          </Badge>

          {isOrderCancellableByCustomer(order.status) && (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<XCircle className="h-3.5 w-3.5 text-rose-600" />}
              onClick={() => setIsCancelModalOpen(true)}
              className="border-rose-200 text-rose-600 hover:bg-rose-50"
            >
              {t.tracking.cancelOrderBtn}
            </Button>
          )}
        </div>
      </div>

      {/* Header Card & OrderTimeline */}
      <Card padding="lg" className="mb-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-mono text-xl font-extrabold text-slate-900 sm:text-2xl">
                #{order.orderNumber}
              </h1>
              <OrderStatusBadge
                status={order.status}
                locale={locale}
                size="md"
              />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                <Store className="h-3.5 w-3.5 text-brand-600" />
                {order.chainName} · {order.branchName}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                {order.addressSnapshot.addressText}
              </span>
              {order.scheduledSlot && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  {order.scheduledSlot}
                </span>
              )}
            </div>
          </div>

          {order.deliveryPin && (
            <div
              className={cn(
                'flex items-center gap-3 rounded-2xl border px-4 py-2.5 transition',
                showPinProminent
                  ? 'border-brand-600 bg-brand-700 text-white shadow-elevated'
                  : 'border-surface-border bg-surface-canvas text-slate-900',
              )}
            >
              <KeyRound
                className={cn(
                  'h-5 w-5',
                  showPinProminent ? 'text-amber-300' : 'text-brand-600',
                )}
              />
              <div>
                <span
                  className={cn(
                    'block text-[10px] font-bold uppercase tracking-wider',
                    showPinProminent ? 'text-brand-100' : 'text-slate-500',
                  )}
                >
                  {t.tracking.deliveryPinTitle}
                </span>
                <span className="font-mono text-xl font-black tracking-[0.25em]">
                  {order.deliveryPin}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Special PIN Banner when ON_THE_WAY */}
        {order.status === OrderStatus.ON_THE_WAY && order.deliveryPin && (
          <div className="mt-4 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-xs font-medium text-brand-900">
            {t.tracking.deliveryPinHint}{' '}
            <strong className="ml-1 font-mono text-sm font-black tracking-widest text-brand-700">
              {order.deliveryPin}
            </strong>
          </div>
        )}

        <div className="mt-6">
          <OrderTimeline status={order.status} locale={locale} />
          {order.cancelReason &&
            (order.status === OrderStatus.CANCELLED ||
              order.status === OrderStatus.DISPUTED) && (
              <p className="mt-2.5 text-xs font-medium text-rose-700">
                {t.tracking.cancelReasonLabel} {order.cancelReason}
              </p>
            )}
        </div>
      </Card>

      {/* Prominent Substitution Proposal Alert Banner */}
      {pendingSubstitutions.length > 0 && (
        <section className="mb-6 rounded-3xl border-2 border-amber-400 bg-amber-50 p-5 shadow-card">
          <div className="mb-3 flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-400 text-white">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-amber-950">
                {t.tracking.substitutionAlertTitle}
              </h2>
              <p className="text-xs text-amber-900/80">
                {t.tracking.substitutionAlertDesc}
              </p>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {pendingSubstitutions.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-start gap-3">
                  {item.replacementImageUrl ? (
                    <ProtectedImage
                      src={item.replacementImageUrl}
                      alt={item.replacementName || ''}
                      resolveUrl={resolveAssetUrl}
                      getAccessToken={getAccessToken}
                      className="h-14 w-14 shrink-0"
                    />
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                      <Sparkles className="h-6 w-6" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1 text-xs">
                    <p className="text-slate-400">
                      {t.tracking.originalRequested}{' '}
                      <span className="line-through">
                        {item.customName || item.nameSnapshot}
                      </span>
                    </p>
                    <p className="mt-1 text-sm font-bold text-slate-900">
                      {item.replacementName}
                    </p>
                    {item.replacementPrice !== null && (
                      <p className="mt-0.5 font-bold text-brand-700">
                        {formatUzs(item.replacementPrice, locale)} /{' '}
                        {UNIT_LABELS[item.unit][locale]}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="emerald"
                    size="sm"
                    fullWidth
                    disabled={substitutionMutation.isPending}
                    leftIcon={<Check className="h-4 w-4" />}
                    onClick={() =>
                      substitutionMutation.mutate({
                        itemId: item.id,
                        approve: true,
                      })
                    }
                  >
                    {t.tracking.approveBtn}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    fullWidth
                    disabled={substitutionMutation.isPending}
                    leftIcon={<X className="h-4 w-4" />}
                    onClick={() =>
                      substitutionMutation.mutate({
                        itemId: item.id,
                        approve: false,
                      })
                    }
                    className="border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                  >
                    {t.tracking.rejectBtn}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Main Content Two-Column Layout */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Rating, Items & Receipt */}
        <div className="space-y-6 lg:col-span-7">
          {/* Post-Delivery 1-5 Star Rating Card */}
          {order.status === OrderStatus.DELIVERED && (
            <Card
              padding="md"
              className="border-brand-200 bg-gradient-to-br from-brand-50 to-white"
            >
              <h2 className="text-base font-bold text-slate-900">
                {t.tracking.ratingTitle}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {t.tracking.ratingSubtitle}
              </p>

              {order.customerRating ? (
                <div className="mt-4 rounded-2xl border border-brand-100 bg-white p-4">
                  <div className="flex items-center gap-1 text-amber-400">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={cn(
                          'h-5 w-5',
                          star <= order.customerRating!
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-200',
                        )}
                      />
                    ))}
                    <span className="ml-2 text-xs font-bold text-brand-700">
                      {t.tracking.ratingSubmitted}
                    </span>
                  </div>
                  {order.customerReview && (
                    <p className="mt-2 text-sm text-slate-700">
                      “{order.customerReview}”
                    </p>
                  )}
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  <div className="flex items-center gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRatingValue(star)}
                        className="rounded-xl p-1 transition hover:scale-110 cursor-pointer"
                        aria-label={`${star} star`}
                      >
                        <Star
                          className={cn(
                            'h-7 w-7',
                            star <= ratingValue
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-300',
                          )}
                        />
                      </button>
                    ))}
                  </div>
                  <Textarea
                    rows={2}
                    value={ratingReview}
                    onChange={(e) => setRatingReview(e.target.value)}
                    placeholder={t.tracking.ratingPlaceholder}
                  />
                  <Button
                    variant="primary"
                    size="md"
                    loading={ratingMutation.isPending}
                    onClick={() =>
                      ratingMutation.mutate({
                        rating: ratingValue,
                        review: ratingReview.trim() || undefined,
                      })
                    }
                  >
                    {t.tracking.submitRating}
                  </Button>
                </div>
              )}
            </Card>
          )}

          {/* Items Checklist */}
          <Card padding="md">
            <h2 className="mb-4 text-base font-bold text-slate-900">
              {t.tracking.itemsTitle} ({order.items.length})
            </h2>

            <div className="space-y-3">
              {order.items.map((item) => {
                const isSubstProp =
                  item.status === OrderItemStatus.SUBSTITUTION_PROPOSED;
                const badgeVariant =
                  item.status === OrderItemStatus.FOUND ||
                  item.status === OrderItemStatus.SUBSTITUTED
                    ? 'success'
                    : item.status === OrderItemStatus.SUBSTITUTION_PROPOSED
                      ? 'warning'
                      : item.status === OrderItemStatus.NOT_FOUND
                        ? 'danger'
                        : 'neutral';

                return (
                  <div
                    key={item.id}
                    className={cn(
                      'rounded-2xl border p-3.5 transition',
                      isSubstProp
                        ? 'border-amber-400 bg-amber-50/70'
                        : item.status === OrderItemStatus.NOT_FOUND
                          ? 'border-surface-border bg-surface-canvas/60 opacity-75'
                          : 'border-surface-border bg-surface-canvas/50',
                    )}
                  >
                    <div className="flex items-start gap-3">
                      {item.imageUrl ? (
                        <ProtectedImage
                          src={item.imageUrl}
                          alt={item.nameSnapshot}
                          resolveUrl={resolveAssetUrl}
                          getAccessToken={getAccessToken}
                          enableLightbox={false}
                          className="h-12 w-12 shrink-0"
                        />
                      ) : (
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-surface-border bg-white text-slate-400 shadow-sm">
                          {item.customName ? (
                            <Sparkles className="h-5 w-5 text-accent-500" />
                          ) : (
                            <Package className="h-5 w-5" />
                          )}
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {item.customName && (
                              <Badge variant="accent" size="sm">
                                {t.customItem.badge}
                              </Badge>
                            )}
                            <span
                              className={cn(
                                'text-sm font-bold',
                                item.status === OrderItemStatus.NOT_FOUND
                                  ? 'text-slate-500 line-through'
                                  : 'text-slate-900',
                              )}
                            >
                              {item.customName || item.nameSnapshot}
                            </span>
                          </div>
                          <Badge variant={badgeVariant} size="sm">
                            {ITEM_STATUS_LABELS[item.status][locale]}
                          </Badge>
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                          <span>
                            {t.tracking.requested}{' '}
                            <strong>
                              {item.requestedQty}{' '}
                              {UNIT_LABELS[item.unit][locale]}
                            </strong>{' '}
                            {item.estimatedUnitPrice > 0 &&
                              `(${formatUzs(item.estimatedUnitPrice, locale)})`}
                          </span>
                          {item.actualQty !== null && (
                            <span className="text-brand-700">
                              {t.tracking.actual}{' '}
                              <strong>
                                {item.actualQty}{' '}
                                {UNIT_LABELS[item.unit][locale]}
                              </strong>
                              {item.actualUnitPrice !== null &&
                                ` × ${formatUzs(item.actualUnitPrice, locale)}`}
                            </span>
                          )}
                        </div>

                        {item.note && (
                          <p className="mt-1 text-xs text-slate-500">
                            {t.cart.notePrefix} {item.note}
                          </p>
                        )}

                        {item.replacementName && (
                          <div className="mt-2 rounded-xl border border-amber-200 bg-white p-2.5 text-xs">
                            <span className="font-semibold text-amber-800">
                              {t.tracking.proposedReplacement}{' '}
                            </span>
                            <span className="font-bold text-slate-900">
                              {item.replacementName}
                            </span>
                            {item.replacementPrice !== null && (
                              <span className="ml-1.5 font-bold text-brand-700">
                                ({formatUzs(item.replacementPrice, locale)})
                              </span>
                            )}

                            {isSubstProp && (
                              <div className="mt-2 flex gap-2">
                                <Button
                                  variant="emerald"
                                  size="sm"
                                  disabled={substitutionMutation.isPending}
                                  leftIcon={<Check className="h-3.5 w-3.5" />}
                                  onClick={() =>
                                    substitutionMutation.mutate({
                                      itemId: item.id,
                                      approve: true,
                                    })
                                  }
                                >
                                  {t.tracking.approveBtn}
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={substitutionMutation.isPending}
                                  leftIcon={<X className="h-3.5 w-3.5" />}
                                  onClick={() =>
                                    substitutionMutation.mutate({
                                      itemId: item.id,
                                      approve: false,
                                    })
                                  }
                                  className="border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                                >
                                  {t.tracking.rejectBtn}
                                </Button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Receipt & Financial Breakdown */}
          <Card padding="md">
            <div className="mb-4 flex items-center gap-2.5">
              <Receipt className="h-5 w-5 text-brand-600" />
              <h2 className="text-base font-bold text-slate-900">
                {t.tracking.receiptTitle}
              </h2>
            </div>

            {order.priceVariancePercent !== null &&
              Math.abs(order.priceVariancePercent) > 5 && (
                <div className="mb-4 flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    {t.tracking.priceVarianceWarning.replace(
                      '{percent}',
                      String(order.priceVariancePercent),
                    )}
                  </span>
                </div>
              )}

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>{t.tracking.estimatedItems}</span>
                  <span className="font-semibold">
                    {formatUzs(order.estimatedItemsTotal, locale)}
                  </span>
                </div>
                {order.actualItemsTotal !== null && (
                  <div className="flex justify-between text-brand-700">
                    <span className="font-medium">{t.tracking.actualItems}</span>
                    <span className="font-bold">
                      {formatUzs(order.actualItemsTotal, locale)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>{t.tracking.serviceFee}</span>
                  <span className="font-semibold">
                    {formatUzs(order.serviceFee, locale)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>{t.tracking.deliveryFee}</span>
                  <span className="font-semibold">
                    {formatUzs(order.deliveryFee, locale)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-surface-border pt-2 text-base font-extrabold text-slate-900">
                  <span>{t.tracking.totalToPay}</span>
                  <span className="text-brand-700">
                    {formatUzs(order.finalTotal ?? order.estimatedTotal, locale)}
                  </span>
                </div>
                <div className="pt-1 text-xs text-slate-500">
                  {t.tracking.paymentMethod}:{' '}
                  <span className="font-semibold text-slate-700">
                    {order.paymentMethod === PaymentMethod.CARD_ON_DELIVERY
                      ? t.checkout.cardOnDelivery
                      : t.checkout.cashOnDelivery}
                  </span>
                </div>
              </div>

              <div>
                {order.receiptImageUrl ? (
                  <div className="space-y-1.5">
                    <ProtectedImage
                      src={order.receiptImageUrl}
                      alt={t.tracking.receiptTitle}
                      resolveUrl={resolveAssetUrl}
                      getAccessToken={getAccessToken}
                      enableLightbox={true}
                      className="h-44 w-full rounded-2xl"
                      fallback={
                        <div className="flex h-full min-h-[160px] flex-col items-center justify-center rounded-2xl border border-dashed border-surface-border bg-surface-canvas p-4 text-center text-xs text-slate-500">
                          <Receipt className="mb-2 h-6 w-6 text-slate-300" />
                          {t.tracking.noReceiptYet}
                        </div>
                      }
                    />
                    <p className="text-center text-[11px] font-medium text-slate-500">
                      {t.tracking.viewReceiptFull}
                    </p>
                  </div>
                ) : (
                  <div className="flex h-full min-h-[140px] flex-col items-center justify-center rounded-2xl border border-dashed border-surface-border bg-surface-canvas p-4 text-center text-xs text-slate-500">
                    <Receipt className="mb-2 h-6 w-6 text-slate-300" />
                    {t.tracking.noReceiptYet}
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>

        {/* Right Column: Shopper Info & OrderChatPanel */}
        <div className="space-y-6 lg:col-span-5">
          {/* Shopper Info Card */}
          <Card padding="md">
            <h2 className="mb-3 text-base font-bold text-slate-900">
              {t.tracking.shopperTitle}
            </h2>

            {order.shopper ? (
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-surface-border bg-surface-canvas p-3.5">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-100 text-brand-700">
                    <User className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {order.shopper.fullName || 'BozorlikGo Shopper'}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                      {typeof order.shopper.ratingAvg === 'number' && (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          {order.shopper.ratingAvg.toFixed(1)}
                        </span>
                      )}
                      {order.shopper.vehicleType && (
                        <Badge variant="neutral" size="sm">
                          <VehicleIcon type={order.shopper.vehicleType} />
                          {t.tracking.vehicleLabels[order.shopper.vehicleType]}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>

                <a
                  href={`tel:${order.shopper.phone}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-brand-800"
                >
                  <Phone className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">
                    {t.tracking.callShopper}
                  </span>
                </a>
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-medium text-amber-900">
                <Loader2 className="h-5 w-5 shrink-0 animate-spin text-amber-600" />
                <span>{t.tracking.searchingShopper}</span>
              </div>
            )}
          </Card>

          {/* Live Chat Panel (@bozorlik/ui) */}
          <OrderChatPanel
            messages={order.messages}
            currentUserId={user?.id ?? ''}
            locale={locale}
            title={`${t.tracking.chatTitle} (${order.messages.length})`}
            onSendMessage={async (message, imageUrl) => {
              await sendMessageMutation.mutateAsync({ message, imageUrl });
            }}
            onUploadImage={async (file) => {
              const res = await uploadFile(file, 'chat');
              return res.url;
            }}
            resolveAssetUrl={resolveAssetUrl}
            getAccessToken={getAccessToken}
            disabled={order.status === OrderStatus.CANCELLED}
            heightClassName="h-[380px]"
          />
        </div>
      </div>

      {/* Cancel Order Modal */}
      <Modal
        open={isCancelModalOpen}
        onClose={() => setIsCancelModalOpen(false)}
        maxWidth="md"
        mobileSheet={false}
        title={
          <span className="inline-flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <XCircle className="h-4 w-4" />
            </span>
            <span>{t.tracking.cancelModalTitle}</span>
          </span>
        }
        subtitle={t.tracking.cancelModalDesc}
        footer={
          <div className="flex justify-end gap-2.5">
            <Button
              variant="outline"
              size="md"
              onClick={() => setIsCancelModalOpen(false)}
            >
              {t.tracking.keepOrder}
            </Button>
            <Button
              variant="danger"
              size="md"
              loading={cancelMutation.isPending}
              onClick={() =>
                cancelMutation.mutate(cancelReason.trim() || undefined)
              }
            >
              {t.tracking.confirmCancel}
            </Button>
          </div>
        }
      >
        <Textarea
          rows={2}
          value={cancelReason}
          onChange={(e) => setCancelReason(e.target.value)}
          placeholder={t.tracking.cancelReasonPlaceholder}
        />
      </Modal>
    </div>
  );
}
