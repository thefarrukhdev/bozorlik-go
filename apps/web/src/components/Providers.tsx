'use client';

import { ToastProvider } from '@bozorlik/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React, { useState } from 'react';
import { AddressProvider } from '@/lib/address';
import { AuthProvider } from '@/lib/auth';
import { CartProvider } from '@/lib/cart';
import { I18nProvider } from '@/lib/i18n';
import { AddressModal } from './AddressModal';
import { CartSwitchBranchModal } from './CartSwitchBranchModal';
import { LoginModal } from './LoginModal';
import { Navbar } from './Navbar';

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 20_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <ToastProvider>
          <AuthProvider>
            <AddressProvider>
              <CartProvider>
                <div className="min-h-screen bg-surface-canvas text-stone-900">
                  <Navbar />
                  <main>{children}</main>
                </div>
                <AddressModal />
                <LoginModal />
                <CartSwitchBranchModal />
              </CartProvider>
            </AddressProvider>
          </AuthProvider>
        </ToastProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}
