import {
  Locale,
  ORDER_STATUS_LABELS,
  OrderStatus,
} from '@bozorlik/shared';
import { AlertTriangle, Check, XCircle } from 'lucide-react';
import React from 'react';
import { cn } from '../utils';

const TIMELINE_STEPS: OrderStatus[] = [
  OrderStatus.CREATED,
  OrderStatus.SEARCHING_SHOPPER,
  OrderStatus.ASSIGNED,
  OrderStatus.AT_STORE,
  OrderStatus.PICKING,
  OrderStatus.CHECKOUT_CONFIRMED,
  OrderStatus.ON_THE_WAY,
  OrderStatus.DELIVERED,
];

export interface OrderTimelineProps {
  status: OrderStatus;
  locale?: Locale;
  compact?: boolean;
  className?: string;
}

export function OrderTimeline({
  status,
  locale = 'uz',
  compact = false,
  className,
}: OrderTimelineProps) {
  if (status === OrderStatus.CANCELLED) {
    return (
      <div
        className={cn(
          'flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-800',
          className,
        )}
      >
        <XCircle className="h-5 w-5 shrink-0 text-rose-600" />
        <p className="text-sm font-semibold">
          {ORDER_STATUS_LABELS.CANCELLED[locale]}
        </p>
      </div>
    );
  }

  if (status === OrderStatus.DISPUTED) {
    return (
      <div
        className={cn(
          'flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900',
          className,
        )}
      >
        <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
        <p className="text-sm font-semibold">
          {ORDER_STATUS_LABELS.DISPUTED[locale]}
        </p>
      </div>
    );
  }

  const activeIdx = Math.max(0, TIMELINE_STEPS.indexOf(status));

  return (
    <div className={cn('space-y-2', className)}>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
        {TIMELINE_STEPS.map((step, idx) => {
          const completed = idx < activeIdx || status === OrderStatus.DELIVERED;
          const current = idx === activeIdx && status !== OrderStatus.DELIVERED;
          const label = ORDER_STATUS_LABELS[step][locale];

          return (
            <div key={step} className="flex flex-col items-start gap-1.5">
              <div className="flex w-full items-center gap-1.5">
                <div
                  className={cn(
                    'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold transition-colors',
                    completed && 'bg-brand-600 text-white',
                    current &&
                      'bg-accent-500 text-white ring-4 ring-accent-100',
                    !completed &&
                      !current &&
                      'bg-stone-200 text-stone-500',
                  )}
                >
                  {completed ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                </div>
                <div
                  className={cn(
                    'h-1 flex-1 rounded-full',
                    completed
                      ? 'bg-brand-600'
                      : current
                        ? 'bg-accent-400'
                        : 'bg-stone-200',
                  )}
                />
              </div>
              {!compact ? (
                <span
                  className={cn(
                    'text-[11px] leading-tight',
                    current
                      ? 'font-bold text-stone-900'
                      : completed
                        ? 'font-medium text-brand-700'
                        : 'text-stone-400',
                  )}
                >
                  {label}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
