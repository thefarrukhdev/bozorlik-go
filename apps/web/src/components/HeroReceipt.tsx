'use client';

import {
  DEFAULT_PRICING_POLICY,
  calculateOrderTotals,
  formatUzs,
} from '@bozorlik/shared';
import React, { useMemo } from 'react';
import { useI18n } from '@/lib/i18n';

interface SampleLine {
  nameUz: string;
  nameRu: string;
  qty: string;
  price: number;
  substituted?: boolean;
}

const SAMPLE_LINES: SampleLine[] = [
  { nameUz: 'Qizil olma, qattiq', nameRu: 'Яблоки красные, твёрдые', qty: '2 kg', price: 38000 },
  { nameUz: 'Patir non', nameRu: 'Патыр', qty: '2', price: 10000 },
  { nameUz: 'Sut 1 l', nameRu: 'Молоко 1 л', qty: '1', price: 14500, substituted: true },
  { nameUz: 'Pomidor', nameRu: 'Помидоры', qty: '1.5 kg', price: 27000 },
];

const SAMPLE_DISTANCE_KM = 3;

function Rule({ strong = false }: { strong?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={
        strong
          ? 'my-3 border-t border-stone-900'
          : 'my-3 border-t border-dashed border-stone-400'
      }
    />
  );
}

/**
 * Illustrative till receipt for the hero. Totals are computed with the same
 * pricing function the checkout uses, so the sample never drifts from the real
 * maths.
 */
export function HeroReceipt() {
  const { locale, t } = useI18n();

  const totals = useMemo(
    () =>
      calculateOrderTotals({
        itemsSubtotal: SAMPLE_LINES.reduce((sum, l) => sum + l.price, 0),
        distanceKm: SAMPLE_DISTANCE_KM,
        pricing: DEFAULT_PRICING_POLICY,
      }),
    [],
  );

  const money = (n: number) => formatUzs(n, locale);

  return (
    <figure
      className="receipt mx-auto w-full max-w-[340px] px-5 pb-5 pt-5 text-stone-900"
      aria-label={t.hero.receiptLabel}
    >
      <figcaption className="flex items-baseline justify-between font-mono text-[11px] uppercase tracking-wider text-stone-500">
        <span>{t.hero.receiptLabel}</span>
        <span>№ 000128</span>
      </figcaption>
      <p className="mt-2 text-sm font-semibold">{t.hero.receiptStore}</p>

      <Rule />

      <ul className="space-y-2">
        {SAMPLE_LINES.map((line) => (
          <li key={line.nameUz} className="flex items-baseline gap-2 text-[13px]">
            <span className="min-w-0 flex-1">
              <span className="block truncate">
                {locale === 'ru' ? line.nameRu : line.nameUz}
              </span>
              {line.substituted ? (
                <span className="font-mono text-[10px] uppercase tracking-wide text-accent-600">
                  {t.hero.receiptSubstituted}
                </span>
              ) : null}
            </span>
            <span className="num shrink-0 text-[12px] text-stone-500">
              {line.qty}
            </span>
            <span className="num w-[72px] shrink-0 text-right">
              {new Intl.NumberFormat('ru-RU').format(line.price)}
            </span>
          </li>
        ))}
      </ul>

      <Rule />

      <dl className="space-y-1 text-[13px]">
        <div className="flex justify-between">
          <dt className="text-stone-500">{t.hero.receiptSubtotal}</dt>
          <dd className="num">{money(totals.itemsSubtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-stone-500">{t.hero.receiptService}</dt>
          <dd className="num">{money(totals.serviceFee)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-stone-500">{t.hero.receiptDelivery}</dt>
          <dd className="num">{money(totals.deliveryFee)}</dd>
        </div>
      </dl>

      <Rule strong />

      <div className="flex items-baseline justify-between">
        <span className="font-mono text-xs uppercase tracking-wider">
          {t.hero.receiptTotal}
        </span>
        <span className="num text-lg font-semibold">{money(totals.total)}</span>
      </div>

      <p className="mt-4 font-mono text-[10px] leading-snug text-stone-400">
        {t.hero.receiptNote}
      </p>
    </figure>
  );
}
