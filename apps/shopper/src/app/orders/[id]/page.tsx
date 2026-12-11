'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  Package,
  Play,
  Star,
  Store,
  XCircle,
} from 'lucide-react';
import {
  formatUzs,
  ORDER_STATUS_LABELS,
  OrderMessageDto,
  OrderStatus,
  ShopperVerificationStatus,
} from '@bozorlik/shared';
import {
  Badge,
  Button,
  Card,
  CardSkeleton,
  cn,
  EmptyState,
  OrderStatusBadge,
  OrderTimeline,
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
import { useOrderRoomSocket } from '@/lib/socket';
import { AppShell } from '@/components/AppShell';
import { PickingChecklist } from '@/components/order/PickingChecklist';
import { OrderChatPanel } from '@/components/order/OrderChatPanel';
import { CheckoutCard } from '@/components/order/CheckoutCard';
import { DeliveryCard } from '@/components/order/DeliveryCard';
import { buildGoogleMapsUrl, buildYandexMapsUrl } from '@/lib/utils';

export default function OrderWorkspacePage() {
  const params = useParams<{ id: string }>();
  const orderId = params?.id;
  const router = useRouter();
  const queryClient = useQueryClient();

  const { user, profile, isInitialized, isApproved } = useAuth();
  const { locale, t, substitutionPolicyLabel, paymentMethodLabel } = useI18n();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<'workflow' | 'chat'>('workflow');
  const [unreadChat, setUnreadChat] = useState(0);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  useEffect(() => {
    if (!isInitialized) return;
    if (!user) {
      router.replace('/login');
      return;
    }
    if (!profile || profile.status !== ShopperVerificationStatus.APPROVED) {
      router.replace('/onboarding');
    }
  }, [isInitialized, user, profile, router]);

  const {
    data: order,
    isLoading,
    error,
    refetch: refetchOrder,
  } = useQuery({
    queryKey: ['shopper', 'order', orderId],
    queryFn: () => shopperApi.getOrderDetail(orderId),
    enabled: Boolean(user && isApproved && orderId),
    refetchInterval: 20_000,
  });

  const { data: liveMessages, refetch: refetchMessages } = useQuery({
    queryKey: ['shopper', 'order-messages', orderId],
    queryFn: () => shopperApi.getOrderMessages(orderId),
    enabled: Boolean(user && isApproved && orderId),
  });

  useOrderRoomSocket(orderId, Boolean(user && isApproved && orderId), {
    onOrderUpdated: () => {
      void queryClient.invalidateQueries({
        queryKey: ['shopper', 'order', orderId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['shopper', 'active-orders'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['shopper', 'history-orders'],
      });
    },
    onOrderItemUpdated: () => {
      void queryClient.invalidateQueries({
        queryKey: ['shopper', 'order', orderId],
      });
    },
    onChatMessage: (payload) => {
      if (payload && typeof payload === 'object' && 'id' in payload) {
        const incoming = payload as OrderMessageDto;
        queryClient.setQueryData<OrderMessageDto[]>(
          ['shopper', 'order-messages', orderId],
          (prev) => {
            if (!prev) return [incoming];
            if (prev.some((m) => m.id === incoming.id)) return prev;
            return [...prev, incoming];
          },
        );
        if (activeTab !== 'chat' && incoming.senderId !== user?.id) {
          setUnreadChat((c) => c + 1);
        }
      }
      void queryClient.invalidateQueries({
        queryKey: ['shopper', 'order-messages', orderId],
      });
    },
  });

  async function refreshAll() {
    await Promise.all([
      refetchOrder(),
      refetchMessages(),
      queryClient.invalidateQueries({ queryKey: ['shopper', 'active-orders'] }),
      queryClient.invalidateQueries({ queryKey: ['shopper', 'history-orders'] }),
      queryClient.invalidateQueries({ queryKey: ['shopper', 'earnings'] }),
    ]);
  }

  async function handleTransitionStatus(nextStatus: OrderStatus) {
    if (!order || updatingStatus) return;
    setUpdatingStatus(true);
    try {
      await shopperApi.updateOrderStatus(order.id, nextStatus);
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('errorGeneric'), 'error');
    } finally {
      setUpdatingStatus(false);
    }
  }

  if (!isInitialized || !user || !isApproved) {
    return (
      <AppShell title={t('navActive')}>
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-brand-700" />
        </div>
      </AppShell>
    );
  }

  if (isLoading) {
    return (
      <AppShell title={t('navActive')}>
        <div className="space-y-3">
          <CardSkeleton rows={2} />
          <CardSkeleton rows={4} />
        </div>
      </AppShell>
    );
  }

  if (error || !order) {
    return (
      <AppShell title={t('navActive')}>
        <EmptyState
          icon={<AlertTriangle className="h-6 w-6 text-rose-600" />}
          title={error instanceof Error ? error.message : t('errorGeneric')}
          action={
            <Link href="/">
              <Button variant="primary" size="lg">
                {t('backToFeedBtn')}
              </Button>
            </Link>
          }
          className="rounded-3xl"
        />
      </AppShell>
    );
  }

  const messages = liveMessages ?? order.messages ?? [];
  const branch = order.branch;
  const statusTitle =
    ORDER_STATUS_LABELS[order.status]?.[locale] ?? order.status;

  return (
    <AppShell title={`#${order.orderNumber}`}>
      <div className="space-y-4">
        {/* Top Subheader */}
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/active"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-surface-border bg-white px-3 text-xs font-bold text-slate-700 shadow-card transition hover:bg-surface-muted"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{t('back')}</span>
          </Link>
          <OrderStatusBadge status={order.status} locale={locale} size="md" />
        </div>

        {/* Order Timeline Card */}
        <Card padding="sm" className="space-y-2.5 rounded-2xl">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-xs font-extrabold text-slate-800">
              {statusTitle}
            </span>
            <Badge variant="brand" size="sm" className="tabular-nums">
              +{formatUzs(order.shopperEarning, locale)}
            </Badge>
          </div>
          <OrderTimeline status={order.status} locale={locale} compact />
        </Card>

        {/* Segmented Workflow / Chat Tabs */}
        <Card
          padding="none"
          className="grid grid-cols-2 gap-1.5 rounded-2xl p-1.5"
        >
          <button
            type="button"
            onClick={() => setActiveTab('workflow')}
            className={cn(
              'flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer',
              activeTab === 'workflow'
                ? 'bg-brand-700 text-white shadow-sm'
                : 'text-slate-600 hover:bg-surface-muted',
            )}
          >
            <Package className="h-4 w-4" />
            <span>{t('tabWorkflow')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('chat');
              setUnreadChat(0);
            }}
            className={cn(
              'flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer',
              activeTab === 'chat'
                ? 'bg-brand-900 text-white shadow-sm'
                : 'text-slate-600 hover:bg-surface-muted',
            )}
          >
            <MessageCircle className="h-4 w-4" />
            <span>{t('tabChat')}</span>
            {(unreadChat > 0 || messages.length > 0) && (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums',
                  unreadChat > 0
                    ? 'bg-accent-500 text-white'
                    : activeTab === 'chat'
                      ? 'bg-white/20 text-white'
                      : 'bg-surface-muted text-slate-700',
                )}
              >
                {unreadChat > 0 ? `+${unreadChat}` : messages.length}
              </span>
            )}
          </button>
        </Card>

        {/* TAB: CHAT */}
        {activeTab === 'chat' ? (
          <OrderChatPanel
            orderId={order.id}
            messages={messages}
            onMessageSent={refreshAll}
            heightClassName="h-96"
          />
        ) : (
          /* TAB: WORKFLOW */
          <div className="space-y-4">
            {/* STAGE 1 & 2: ASSIGNED / AT_STORE */}
            {(order.status === OrderStatus.ASSIGNED ||
              order.status === OrderStatus.AT_STORE) && (
              <>
                <Card padding="md" className="rounded-3xl">
                  <div className="flex items-start gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-brand-200/70">
                      <Store className="h-6 w-6" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="inline-block rounded-lg bg-slate-900 px-2 py-0.5 text-[10px] font-extrabold uppercase text-white">
                        {branch.chain?.name ?? order.chainName}
                      </span>
                      <h2 className="mt-1 text-base font-extrabold text-slate-900">
                        {branch.name}
                      </h2>
                      <p className="mt-1 flex items-start gap-1.5 text-xs text-slate-600">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-700" />
                        <span>{branch.addressText}</span>
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-slate-500">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        <span>
                          {t('workingHours')}: {branch.workingHours}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Store Map Buttons */}
                  <div className="mt-4 grid grid-cols-2 gap-2.5">
                    <a
                      href={buildYandexMapsUrl(branch.lat, branch.lng)}
                      target="_blank"
                      rel="noreferrer"
                      className="flex h-11 items-center justify-center gap-1.5 rounded-2xl border border-amber-300 bg-amber-50 text-xs font-extrabold text-slate-900 transition hover:bg-amber-100 active:scale-95"
                    >
                      <Navigation className="h-4 w-4 text-rose-600" />
                      <span>{t('openInYandex')}</span>
                      <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
                    </a>
                    <a
                      href={buildGoogleMapsUrl(branch.lat, branch.lng)}
                      target="_blank"
                      rel="noreferrer"
                      className="flex h-11 items-center justify-center gap-1.5 rounded-2xl border border-sky-200 bg-sky-50 text-xs font-extrabold text-sky-900 transition hover:bg-sky-100 active:scale-95"
                    >
                      <MapPin className="h-4 w-4 text-sky-600" />
                      <span>{t('openInGoogle')}</span>
                      <ExternalLink className="h-3.5 w-3.5 text-sky-600" />
                    </a>
                  </div>
                </Card>

                {/* Order Overview Metrics */}
                <Card padding="md" className="rounded-3xl">
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-2xl border border-surface-border bg-surface-canvas p-3">
                      <p className="font-medium text-slate-500">
                        {t('estItemsSubtotal')}
                      </p>
                      <p className="mt-0.5 text-base font-extrabold text-slate-900 tabular-nums">
                        {formatUzs(order.estimatedItemsTotal, locale)}
                      </p>
                      <p className="mt-1 text-slate-500">
                        {order.items.length} {t('itemsUnitShort')}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-brand-200 bg-brand-50 p-3">
                      <p className="font-bold text-brand-700">
                        {t('yourEarning')}
                      </p>
                      <p className="mt-0.5 text-base font-black text-brand-700 tabular-nums">
                        +{formatUzs(order.shopperEarning, locale)}
                      </p>
                      <p className="mt-1 truncate font-semibold text-brand-800">
                        {paymentMethodLabel(order.paymentMethod)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 rounded-2xl border border-surface-border bg-surface-canvas px-3.5 py-2.5 text-xs text-slate-700">
                    <span className="font-bold">{t('customerPolicyLabel')}: </span>
                    <span>
                      {substitutionPolicyLabel(order.substitutionPolicy)}
                    </span>
                  </div>
                </Card>

                {order.status === OrderStatus.ASSIGNED ? (
                  <Button
                    type="button"
                    variant="primary"
                    size="xl"
                    fullWidth
                    loading={updatingStatus}
                    onClick={() =>
                      void handleTransitionStatus(OrderStatus.AT_STORE)
                    }
                    leftIcon={<Store className="h-5 w-5" />}
                    className="h-14 font-extrabold shadow-sm"
                  >
                    {t('arrivedAtStoreBtn')}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="primary"
                    size="xl"
                    fullWidth
                    loading={updatingStatus}
                    onClick={() =>
                      void handleTransitionStatus(OrderStatus.PICKING)
                    }
                    leftIcon={<Play className="h-5 w-5" />}
                    className="h-14 font-extrabold shadow-sm"
                  >
                    {t('startPickingBtn')}
                  </Button>
                )}
              </>
            )}

            {/* STAGE 3: PICKING */}
            {order.status === OrderStatus.PICKING && (
              <>
                <PickingChecklist
                  orderId={order.id}
                  items={order.items}
                  onItemUpdated={refreshAll}
                />

                {/* Live Customer Chat */}
                <OrderChatPanel
                  orderId={order.id}
                  messages={messages}
                  onMessageSent={refreshAll}
                />

                {/* Checkout Section */}
                <CheckoutCard order={order} onCheckedOut={refreshAll} />
              </>
            )}

            {/* STAGE 4 & 5: CHECKOUT_CONFIRMED / ON_THE_WAY */}
            {(order.status === OrderStatus.CHECKOUT_CONFIRMED ||
              order.status === OrderStatus.ON_THE_WAY) && (
              <DeliveryCard order={order} onUpdated={refreshAll} />
            )}

            {/* STAGE 6: DELIVERED */}
            {order.status === OrderStatus.DELIVERED && (
              <Card
                padding="lg"
                className="rounded-3xl border-brand-200 text-center"
              >
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-brand-50 text-brand-700 ring-1 ring-brand-200">
                  <CheckCircle2 className="h-9 w-9" />
                </div>
                <h2 className="mt-4 text-xl font-black text-slate-900">
                  {t('deliveredSuccessTitle')}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {t('deliveredSuccessSub')}
                </p>

                <div className="mt-5 rounded-2xl border border-brand-200 bg-brand-700 p-4 text-white">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                    {t('yourEarning')}
                  </p>
                  <p className="mt-0.5 text-2xl font-black tabular-nums">
                    +{formatUzs(order.shopperEarning, locale)}
                  </p>
                </div>

                {order.receiptImageUrl && (
                  <div className="mt-4 space-y-1.5 text-left">
                    <p className="text-xs font-bold text-slate-600">
                      {t('receiptPhotoLabel')}
                    </p>
                    <ProtectedImage
                      src={order.receiptImageUrl}
                      alt={t('receiptPhotoLabel')}
                      resolveUrl={resolveAssetUrl}
                      getAccessToken={getStoredAccessToken}
                      className="h-36 w-full rounded-2xl"
                    />
                  </div>
                )}

                {order.customerRating !== null && (
                  <div className="mt-4 rounded-2xl border border-surface-border bg-surface-canvas p-3.5 text-left">
                    <div className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                      <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                      <span>{order.customerRating} / 5</span>
                    </div>
                    {order.customerReview && (
                      <p className="mt-1 text-xs text-slate-600">
                        “{order.customerReview}”
                      </p>
                    )}
                  </div>
                )}

                <Link href="/" className="mt-5 block">
                  <Button
                    variant="primary"
                    size="xl"
                    fullWidth
                    className="h-14 font-extrabold"
                  >
                    {t('backToFeedBtn')}
                  </Button>
                </Link>
              </Card>
            )}

            {/* CANCELLED / DISPUTED */}
            {(order.status === OrderStatus.CANCELLED ||
              order.status === OrderStatus.DISPUTED) && (
              <Card
                padding="lg"
                className="rounded-3xl border-rose-200 text-center"
              >
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
                  <XCircle className="h-8 w-8" />
                </div>
                <h2 className="mt-3 text-lg font-extrabold text-slate-900">
                  {order.status === OrderStatus.CANCELLED
                    ? t('cancelledTitle')
                    : t('disputedTitle')}
                </h2>
                {order.cancelReason && (
                  <p className="mt-1.5 text-xs text-slate-600">
                    {order.cancelReason}
                  </p>
                )}
                <Link href="/" className="mt-5 block">
                  <Button variant="primary" size="xl" fullWidth>
                    {t('backToFeedBtn')}
                  </Button>
                </Link>
              </Card>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
