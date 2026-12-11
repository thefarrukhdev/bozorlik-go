'use client';

import { Modal } from '@bozorlik/ui';
import React from 'react';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { CustomerOtpCard } from './CustomerOtpCard';

export function LoginModal() {
  const { isLoginModalOpen, closeLoginModal } = useAuth();
  const { t } = useI18n();

  return (
    <Modal
      open={isLoginModalOpen}
      onClose={closeLoginModal}
      maxWidth="md"
      title={t.nav.login}
      subtitle={t.brandTagline}
    >
      <CustomerOtpCard className="w-full" />
    </Modal>
  );
}
