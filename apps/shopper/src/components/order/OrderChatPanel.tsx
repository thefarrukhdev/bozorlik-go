'use client';

import React from 'react';
import { OrderMessageDto } from '@bozorlik/shared';
import { OrderChatPanel as UiOrderChatPanel } from '@bozorlik/ui';
import { getStoredAccessToken, resolveAssetUrl, shopperApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';

interface OrderChatPanelProps {
  orderId: string;
  messages: OrderMessageDto[];
  onMessageSent?: () => Promise<void> | void;
  disabled?: boolean;
  heightClassName?: string;
}

export function OrderChatPanel({
  orderId,
  messages,
  onMessageSent,
  disabled = false,
  heightClassName = 'h-80',
}: OrderChatPanelProps) {
  const { user } = useAuth();
  const { locale, t } = useI18n();

  return (
    <UiOrderChatPanel
      messages={messages}
      currentUserId={user?.id ?? ''}
      locale={locale}
      title={t('chatTitle')}
      disabled={disabled}
      heightClassName={heightClassName}
      resolveAssetUrl={resolveAssetUrl}
      getAccessToken={getStoredAccessToken}
      onUploadImage={async (file) => {
        const res = await shopperApi.uploadFile(file, 'chat');
        return res.url;
      }}
      onSendMessage={async (message, imageUrl) => {
        await shopperApi.sendOrderMessage(orderId, message, imageUrl);
        await onMessageSent?.();
      }}
    />
  );
}
