'use client';

import {
  ProductUnit,
  SUBSTITUTION_POLICY_LABELS,
  StoreBranchDto,
  SubstitutionPolicy,
  UNIT_LABELS,
} from '@bozorlik/shared';
import {
  Button,
  Input,
  Modal,
  Textarea,
  cn,
  useToast,
} from '@bozorlik/ui';
import { FilePlus2, Minus, Plus } from 'lucide-react';
import React, { useState } from 'react';
import { useCart } from '@/lib/cart';
import { useI18n } from '@/lib/i18n';

interface CustomItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  branch: StoreBranchDto | null;
}

const UNITS: ProductUnit[] = [
  ProductUnit.KG,
  ProductUnit.PIECE,
  ProductUnit.LITER,
];

const POLICIES: SubstitutionPolicy[] = [
  SubstitutionPolicy.ASK_ME,
  SubstitutionPolicy.BEST_MATCH,
  SubstitutionPolicy.REMOVE_ITEM,
];

export function CustomItemModal({
  isOpen,
  onClose,
  branch,
}: CustomItemModalProps) {
  const { locale, t } = useI18n();
  const { addCustomItem } = useCart();
  const toast = useToast();

  const [customName, setCustomName] = useState('');
  const [unit, setUnit] = useState<ProductUnit>(ProductUnit.KG);
  const [requestedQty, setRequestedQty] = useState<number>(1);
  const [estimatedUnitPrice, setEstimatedUnitPrice] = useState<string>('');
  const [substitutionPolicy, setSubstitutionPolicy] =
    useState<SubstitutionPolicy>(SubstitutionPolicy.ASK_ME);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!branch) return null;

  const step = unit === ProductUnit.KG ? 0.5 : 1;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) {
      setError(t.customItem.nameRequired);
      return;
    }

    const parsedPrice = Number(estimatedUnitPrice.replace(/\s+/g, '')) || 0;
    addCustomItem(branch, {
      customName: customName.trim(),
      unit,
      requestedQty: Math.max(0.1, requestedQty),
      estimatedUnitPrice: Math.max(0, parsedPrice),
      substitutionPolicy,
      note: note.trim() || undefined,
    });

    toast.success(t.customItem.addedToast);
    setCustomName('');
    setUnit(ProductUnit.KG);
    setRequestedQty(1);
    setEstimatedUnitPrice('');
    setSubstitutionPolicy(SubstitutionPolicy.ASK_ME);
    setNote('');
    setError(null);
    onClose();
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      maxWidth="lg"
      title={
        <span className="inline-flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-50 text-accent-600">
            <FilePlus2 className="h-4 w-4" />
          </span>
          <span>{t.customItem.modalTitle}</span>
        </span>
      }
      subtitle={`${branch.chain.name} · ${branch.name}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="rounded-2xl border border-accent-100 bg-accent-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950">
          {t.customItem.modalDesc}
        </p>

        <Input
          label={t.customItem.nameLabel}
          type="text"
          value={customName}
          onChange={(e) => {
            setCustomName(e.target.value);
            if (error) setError(null);
          }}
          placeholder={t.customItem.namePlaceholder}
          error={error ?? undefined}
          autoFocus
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-stone-700">
              {t.customItem.unitLabel}
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {UNITS.map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => {
                    setUnit(u);
                    if (u === ProductUnit.PIECE && requestedQty < 1) {
                      setRequestedQty(1);
                    }
                  }}
                  className={cn(
                    'rounded-xl border py-2 text-xs font-semibold transition cursor-pointer',
                    unit === u
                      ? 'border-brand-600 bg-brand-600 text-white shadow-sm'
                      : 'border-surface-border bg-white text-stone-700 hover:bg-surface-canvas',
                  )}
                >
                  {UNIT_LABELS[u][locale]}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-stone-700">
              {t.customItem.qtyLabel}
            </label>
            <div className="flex items-center justify-between rounded-xl border border-surface-border bg-surface-canvas p-1">
              <button
                type="button"
                onClick={() =>
                  setRequestedQty((q) =>
                    Math.max(step, Math.round((q - step) * 100) / 100),
                  )
                }
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-stone-700 shadow-sm transition hover:bg-surface-muted cursor-pointer"
                aria-label="Decrease quantity"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="text-sm font-bold text-stone-900">
                {requestedQty} {UNIT_LABELS[unit][locale]}
              </span>
              <button
                type="button"
                onClick={() =>
                  setRequestedQty((q) => Math.round((q + step) * 100) / 100)
                }
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm transition hover:bg-brand-700 cursor-pointer"
                aria-label="Increase quantity"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <Input
          label={t.customItem.estPriceLabel}
          hint={t.customItem.estPriceHint}
          type="number"
          min={0}
          step={500}
          value={estimatedUnitPrice}
          onChange={(e) => setEstimatedUnitPrice(e.target.value)}
          placeholder="0"
        />

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-stone-700">
            {t.customItem.policyLabel}
          </label>
          <div className="space-y-1.5">
            {POLICIES.map((p) => (
              <label
                key={p}
                className={cn(
                  'flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-medium transition',
                  substitutionPolicy === p
                    ? 'border-brand-600 bg-brand-50 text-brand-900'
                    : 'border-surface-border bg-white text-stone-700 hover:bg-surface-canvas',
                )}
              >
                <input
                  type="radio"
                  name="custom-sub-policy"
                  checked={substitutionPolicy === p}
                  onChange={() => setSubstitutionPolicy(p)}
                  className="accent-brand-600"
                />
                <span>{SUBSTITUTION_POLICY_LABELS[p][locale]}</span>
              </label>
            ))}
          </div>
        </div>

        <Textarea
          label={t.customItem.noteLabel}
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t.customItem.notePlaceholder}
        />

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          leftIcon={<Plus className="h-4 w-4" />}
        >
          {t.customItem.submit}
        </Button>
      </form>
    </Modal>
  );
}
