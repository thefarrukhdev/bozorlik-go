import {
  isOrderActive,
  Locale,
  ORDER_STATUS_LABELS,
  OrderStatus,
} from '@bozorlik/shared';
import React from 'react';
import { Badge } from './Badge';

export interface OrderStatusBadgeProps {
  status: OrderStatus;
  locale?: Locale;
  size?: 'sm' | 'md';
  showPulse?: boolean;
  className?: string;
}

export function OrderStatusBadge({
  status,
  locale = 'uz',
  size = 'sm',
  showPulse = true,
  className,
}: OrderStatusBadgeProps) {
  const meta = ORDER_STATUS_LABELS[status] ?? {
    uz: status,
    ru: status,
    badgeVariant: 'neutral' as const,
  };
  const active = showPulse && isOrderActive(status);

  return (
    <Badge
      variant={meta.badgeVariant}
      size={size}
      dot={active}
      pulse={active}
      className={className}
    >
      {locale === 'ru' ? meta.ru : meta.uz}
    </Badge>
  );
}
