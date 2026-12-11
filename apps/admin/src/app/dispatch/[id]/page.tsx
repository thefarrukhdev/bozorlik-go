'use client';

import React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Button } from '@bozorlik/ui';
import { ArrowLeft } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { OrderInspector } from '@/components/order-inspector';

export default function DispatchOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const { t } = useI18n();
  const orderId = params?.id ?? '';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Link href="/dispatch">
          <Button
            type="button"
            variant="outline"
            size="sm"
            leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
          >
            {t('backToDispatch')}
          </Button>
        </Link>
      </div>

      {orderId ? <OrderInspector orderId={orderId} /> : null}
    </div>
  );
}
