'use client';

import { Locale, OrderMessageDto, UserRole } from '@bozorlik/shared';
import { ImagePlus, Loader2, Send, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { cn } from '../utils';
import { ProtectedImage } from './ProtectedImage';

export interface OrderChatPanelProps {
  messages: OrderMessageDto[];
  currentUserId: string;
  locale?: Locale;
  onSendMessage: (message: string, imageUrl?: string) => Promise<unknown>;
  onUploadImage?: (file: File) => Promise<string>;
  resolveAssetUrl?: (url: string | null | undefined) => string | null;
  getAccessToken?: () => string | null;
  disabled?: boolean;
  title?: string;
  className?: string;
  heightClassName?: string;
}

const ROLE_LABELS: Record<UserRole, { uz: string; ru: string }> = {
  CUSTOMER: { uz: 'Mijoz', ru: 'Клиент' },
  SHOPPER: { uz: 'Shopper', ru: 'Шоппер' },
  OPERATOR: { uz: 'Dispetcher', ru: 'Диспетчер' },
  ADMIN: { uz: 'Admin', ru: 'Админ' },
};

export function OrderChatPanel({
  messages,
  currentUserId,
  locale = 'uz',
  onSendMessage,
  onUploadImage,
  resolveAssetUrl,
  getAccessToken,
  disabled = false,
  title,
  className,
  heightClassName = 'h-72',
}: OrderChatPanelProps) {
  const [text, setText] = useState('');
  const [pendingImageUrl, setPendingImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length]);

  const handleUpload = async (file: File | undefined) => {
    if (!file || !onUploadImage) return;
    setError(null);
    setUploading(true);
    try {
      const url = await onUploadImage(file);
      setPendingImageUrl(url);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : locale === 'ru'
            ? 'Ошибка загрузки фото'
            : 'Rasm yuklashda xatolik',
      );
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if ((!trimmed && !pendingImageUrl) || sending || disabled) return;
    setError(null);
    setSending(true);
    try {
      await onSendMessage(
        trimmed || (locale === 'ru' ? 'Фото' : 'Rasm'),
        pendingImageUrl ?? undefined,
      );
      setText('');
      setPendingImageUrl(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : locale === 'ru'
            ? 'Не удалось отправить сообщение'
            : 'Xabar yuborilmadi',
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className={cn(
        'flex flex-col overflow-hidden rounded-2xl border border-surface-border bg-white shadow-card',
        className,
      )}
    >
      {title ? (
        <div className="border-b border-surface-border bg-surface-canvas px-4 py-3 text-sm font-bold text-stone-900">
          {title}
        </div>
      ) : null}

      <div
        ref={listRef}
        className={cn(
          'flex-1 space-y-3 overflow-y-auto bg-surface-canvas/70 p-4',
          heightClassName,
        )}
      >
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-center text-xs text-stone-400">
            {locale === 'ru'
              ? 'Пока нет сообщений. Напишите по заказу или отправьте фото.'
              : 'Hozircha xabarlar yo‘q. Buyurtma bo‘yicha yozing yoki rasm yuboring.'}
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.senderId === currentUserId;
            const roleLabel = ROLE_LABELS[msg.senderRole]?.[locale] ?? msg.senderRole;
            const time = new Date(msg.createdAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <div
                key={msg.id}
                className={cn(
                  'flex flex-col max-w-[85%]',
                  isMine ? 'ml-auto items-end' : 'mr-auto items-start',
                )}
              >
                <span className="mb-1 text-[10px] font-semibold text-stone-500">
                  {msg.senderName || roleLabel} · {roleLabel} · {time}
                </span>
                <div
                  className={cn(
                    'rounded-2xl px-3.5 py-2.5 text-sm shadow-sm space-y-2',
                    isMine
                      ? 'rounded-tr-sm bg-brand-700 text-white'
                      : 'rounded-tl-sm border border-surface-border bg-white text-stone-800',
                  )}
                >
                  {msg.imageUrl ? (
                    <ProtectedImage
                      src={msg.imageUrl}
                      alt="Chat"
                      resolveUrl={resolveAssetUrl}
                      getAccessToken={getAccessToken}
                      className="max-h-44 w-48 border-0"
                    />
                  ) : null}
                  <p className="whitespace-pre-wrap break-words leading-relaxed">
                    {msg.message}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>

      {pendingImageUrl ? (
        <div className="flex items-center gap-2 border-t border-surface-border bg-brand-50/70 px-4 py-2">
          <ProtectedImage
            src={pendingImageUrl}
            alt="Preview"
            resolveUrl={resolveAssetUrl}
            getAccessToken={getAccessToken}
            className="h-12 w-12"
            enableLightbox={false}
          />
          <span className="flex-1 text-xs font-medium text-brand-800">
            {locale === 'ru' ? 'Фото прикреплено' : 'Rasm biriktirildi'}
          </span>
          <button
            type="button"
            onClick={() => setPendingImageUrl(null)}
            className="rounded-lg p-1 text-stone-500 hover:bg-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {error ? (
        <div className="border-t border-rose-200 bg-rose-50 px-4 py-1.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-surface-border bg-white p-2.5"
      >
        {onUploadImage ? (
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                void handleUpload(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              disabled={disabled || uploading}
              onClick={() => fileInputRef.current?.click()}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-surface-border text-stone-600 hover:bg-surface-muted disabled:opacity-50 cursor-pointer"
              title={locale === 'ru' ? 'Прикрепить фото' : 'Rasm biriktirish'}
            >
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ImagePlus className="h-4 w-4" />
              )}
            </button>
          </>
        ) : null}

        <input
          type="text"
          value={text}
          disabled={disabled}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            locale === 'ru' ? 'Написать сообщение...' : 'Xabar yozing...'
          }
          className="h-10 flex-1 rounded-xl border border-surface-border bg-surface-canvas px-3.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-brand-600 focus:bg-white focus:outline-none"
        />

        <button
          type="submit"
          disabled={disabled || sending || (!text.trim() && !pendingImageUrl)}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white transition hover:bg-brand-800 disabled:opacity-45 cursor-pointer"
          aria-label="Send"
        >
          {sending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
        </button>
      </form>
    </div>
  );
}
