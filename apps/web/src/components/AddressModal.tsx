'use client';

import {
  Badge,
  Button,
  Input,
  Modal,
  cn,
  useToast,
} from '@bozorlik/ui';
import {
  Check,
  Loader2,
  MapPin,
  Navigation,
  Trash2,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import React, { useEffect, useState } from 'react';
import {
  TASHKENT_PRESET_DISTRICTS,
  useAddress,
} from '@/lib/address';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';

const AddressMapPicker = dynamic(() => import('./AddressMapPicker'), {
  ssr: false,
  loading: () => (
    <div className="flex h-64 w-full items-center justify-center rounded-2xl border border-surface-border bg-surface-muted text-sm text-slate-500 sm:h-72">
      <Loader2 className="mr-2 h-4 w-4 animate-spin text-brand-600" />
      OpenStreetMap...
    </div>
  ),
});

export function AddressModal() {
  const { locale, t } = useI18n();
  const { isAuthenticated } = useAuth();
  const toast = useToast();
  const {
    selectedAddress,
    savedAddresses,
    isAddressModalOpen,
    closeAddressModal,
    selectAddress,
    saveAndSelectAddress,
    removeSavedAddress,
    isSaving,
  } = useAddress();

  const [label, setLabel] = useState(selectedAddress.label || 'Uy');
  const [addressText, setAddressText] = useState(selectedAddress.addressText);
  const [lat, setLat] = useState(selectedAddress.lat);
  const [lng, setLng] = useState(selectedAddress.lng);
  const [entrance, setEntrance] = useState(selectedAddress.entrance || '');
  const [floor, setFloor] = useState(selectedAddress.floor || '');
  const [apartment, setApartment] = useState(selectedAddress.apartment || '');
  const [comment, setComment] = useState(selectedAddress.comment || '');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isAddressModalOpen) {
      setLabel(selectedAddress.label || (locale === 'ru' ? 'Дом' : 'Uy'));
      setAddressText(selectedAddress.addressText || '');
      setLat(selectedAddress.lat);
      setLng(selectedAddress.lng);
      setEntrance(selectedAddress.entrance || '');
      setFloor(selectedAddress.floor || '');
      setApartment(selectedAddress.apartment || '');
      setComment(selectedAddress.comment || '');
      setError(null);
    }
  }, [isAddressModalOpen, selectedAddress, locale]);

  const quickLabels = [
    t.address.labelHome,
    t.address.labelWork,
    t.address.labelOther,
  ];

  const handleLocateMe = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Math.round(pos.coords.latitude * 1_000_000) / 1_000_000);
        setLng(Math.round(pos.coords.longitude * 1_000_000) / 1_000_000);
      },
      () => {
        // Ignore geolocation denial silently
      },
      { enableHighAccuracy: true, timeout: 6000 },
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addressText.trim()) {
      setError(t.address.addressRequired);
      return;
    }
    setError(null);
    try {
      await saveAndSelectAddress({
        label: label.trim() || t.address.labelHome,
        addressText: addressText.trim(),
        lat,
        lng,
        entrance: entrance.trim() || undefined,
        floor: floor.trim() || undefined,
        apartment: apartment.trim() || undefined,
        comment: comment.trim() || undefined,
      });
      closeAddressModal();
    } catch (err) {
      const msg = err instanceof Error ? err.message : t.common.error;
      setError(msg);
      toast.error(msg);
    }
  };

  return (
    <Modal
      open={isAddressModalOpen}
      onClose={closeAddressModal}
      maxWidth="2xl"
      title={
        <span className="inline-flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <MapPin className="h-4 w-4" />
          </span>
          <span>{t.address.modalTitle}</span>
        </span>
      }
      subtitle={t.address.mapHint}
    >
      <div className="space-y-5">
        {isAuthenticated && savedAddresses.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              {t.address.savedTitle}
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {savedAddresses.map((addr) => {
                const isActive =
                  selectedAddress.id === addr.id ||
                  (Math.abs(selectedAddress.lat - addr.lat) < 0.0002 &&
                    Math.abs(selectedAddress.lng - addr.lng) < 0.0002 &&
                    selectedAddress.addressText === addr.addressText);
                return (
                  <div
                    key={addr.id}
                    className={cn(
                      'flex items-start justify-between gap-2 rounded-2xl border p-3 transition',
                      isActive
                        ? 'border-brand-600 bg-brand-50/40 ring-1 ring-brand-600/20'
                        : 'border-surface-border bg-white hover:border-brand-300',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        selectAddress({
                          id: addr.id,
                          label: addr.label,
                          addressText: addr.addressText,
                          lat: addr.lat,
                          lng: addr.lng,
                          entrance: addr.entrance ?? undefined,
                          floor: addr.floor ?? undefined,
                          apartment: addr.apartment ?? undefined,
                          comment: addr.comment ?? undefined,
                          isDefault: addr.isDefault,
                        });
                        closeAddressModal();
                      }}
                      className="flex-1 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-slate-900">
                          {addr.label}
                        </span>
                        {addr.isDefault && (
                          <Badge variant="brand" size="sm">
                            {t.address.defaultBadge}
                          </Badge>
                        )}
                        {isActive && (
                          <Check className="h-3.5 w-3.5 text-brand-600" />
                        )}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
                        {addr.addressText}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSavedAddress(addr.id)}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      title={t.address.deleteSaved}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {t.address.presetsLabel}
            </span>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Navigation className="h-3.5 w-3.5 text-brand-600" />}
              onClick={handleLocateMe}
            >
              GPS
            </Button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {TASHKENT_PRESET_DISTRICTS.map((preset) => {
              const name = locale === 'ru' ? preset.nameRu : preset.nameUz;
              const active =
                Math.abs(lat - preset.lat) < 0.002 &&
                Math.abs(lng - preset.lng) < 0.002;
              return (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => {
                    setLat(preset.lat);
                    setLng(preset.lng);
                    setAddressText(
                      locale === 'ru'
                        ? preset.addressTextRu
                        : preset.addressTextUz,
                    );
                  }}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-xs font-semibold transition cursor-pointer',
                    active
                      ? 'border-brand-600 bg-brand-600 text-white shadow-sm'
                      : 'border-surface-border bg-surface-canvas text-slate-700 hover:border-brand-400 hover:bg-brand-50',
                  )}
                >
                  {name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <AddressMapPicker
            lat={lat}
            lng={lng}
            onSelectCoords={(nextLat, nextLng) => {
              setLat(nextLat);
              setLng(nextLng);
            }}
          />
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{t.address.mapHint}</span>
            <span className="font-mono text-[11px] text-slate-400">
              {lat.toFixed(4)}, {lng.toFixed(4)}
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              {t.address.labelField}
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {quickLabels.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setLabel(item)}
                  className={cn(
                    'rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer',
                    label === item
                      ? 'border-brand-600 bg-brand-50 text-brand-700'
                      : 'border-surface-border bg-white text-slate-600 hover:bg-surface-canvas',
                  )}
                >
                  {item}
                </button>
              ))}
              <div className="min-w-[140px] flex-1">
                <Input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  className="py-1.5"
                />
              </div>
            </div>
          </div>

          <Input
            label={t.address.addressTextField}
            type="text"
            value={addressText}
            onChange={(e) => {
              setAddressText(e.target.value);
              if (error) setError(null);
            }}
            placeholder={t.address.addressTextPlaceholder}
            error={error ?? undefined}
            required
          />

          <div className="grid grid-cols-3 gap-3">
            <Input
              label={t.address.entranceField}
              type="text"
              value={entrance}
              onChange={(e) => setEntrance(e.target.value)}
              placeholder="2"
            />
            <Input
              label={t.address.floorField}
              type="text"
              value={floor}
              onChange={(e) => setFloor(e.target.value)}
              placeholder="5"
            />
            <Input
              label={t.address.apartmentField}
              type="text"
              value={apartment}
              onChange={(e) => setApartment(e.target.value)}
              placeholder="24"
            />
          </div>

          <Input
            label={t.address.commentField}
            type="text"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t.address.commentPlaceholder}
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            loading={isSaving}
          >
            {isSaving ? t.address.saving : t.address.saveAndUse}
          </Button>
        </form>
      </div>
    </Modal>
  );
}
