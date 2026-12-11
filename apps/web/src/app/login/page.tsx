'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { Suspense, useEffect } from 'react';
import { CustomerOtpCard } from '@/components/CustomerOtpCard';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAuthenticated } = useAuth();
  const { t } = useI18n();

  const nextUrl = searchParams.get('next') || '/';

  useEffect(() => {
    if (isAuthenticated) {
      router.replace(nextUrl);
    }
  }, [isAuthenticated, nextUrl, router]);

  return (
    <div className="mx-auto flex min-h-[calc(100vh-80px)] max-w-md flex-col justify-center px-4 py-10">
      <Link
        href="/"
        className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 transition hover:text-brand-700"
      >
        <ArrowLeft className="h-4 w-4" />
        {t.checkout.backToStore}
      </Link>

      <CustomerOtpCard onSuccess={() => router.replace(nextUrl)} />
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-16 text-center text-sm text-stone-500">
          ...
        </div>
      }
    >
      <LoginPageContent />
    </Suspense>
  );
}
