'use client';

import { Button, Modal } from '@bozorlik/ui';
import { AlertTriangle } from 'lucide-react';
import React from 'react';
import { useCart } from '@/lib/cart';
import { useI18n } from '@/lib/i18n';

export function CartSwitchBranchModal() {
  const {
    pendingBranchSwitch,
    branchSnapshot,
    confirmBranchSwitch,
    cancelBranchSwitch,
  } = useCart();
  const { t } = useI18n();

  const open = Boolean(pendingBranchSwitch && branchSnapshot);
  const message =
    pendingBranchSwitch && branchSnapshot
      ? t.cart.switchBranchDesc
          .replace(
            '{currentBranch}',
            `${branchSnapshot.chainName} · ${branchSnapshot.name}`,
          )
          .replace(
            '{nextBranch}',
            `${pendingBranchSwitch.nextBranch.chain.name} · ${pendingBranchSwitch.nextBranch.name}`,
          )
      : '';

  return (
    <Modal
      open={open}
      onClose={cancelBranchSwitch}
      maxWidth="md"
      mobileSheet={false}
      title={
        <span className="inline-flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <AlertTriangle className="h-4 w-4" />
          </span>
          <span>{t.cart.switchBranchTitle}</span>
        </span>
      }
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <Button variant="outline" size="md" onClick={cancelBranchSwitch}>
            {t.cart.cancel}
          </Button>
          <Button variant="primary" size="md" onClick={confirmBranchSwitch}>
            {t.cart.switchBranchConfirm}
          </Button>
        </div>
      }
    >
      <p className="text-sm leading-relaxed text-stone-600">{message}</p>
    </Modal>
  );
}
