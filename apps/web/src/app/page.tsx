'use client';

import {
  DEFAULT_PRICING_POLICY,
  StoreBranchDto,
  StoreProductDto,
  UNIT_LABELS,
  calculateDeliveryFee,
  calculateDistanceKm,
  formatUzs,
} from '@bozorlik/shared';
import {
  Badge,
  Button,
  Card,
  CardSkeleton,
  EmptyState,
  Input,
  cn,
} from '@bozorlik/ui';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  FilePlus2,
  MapPin,
  Minus,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBasket,
  Store,
  Truck,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CartPanel, MobileCartDrawer } from '@/components/CartSidebar';
import {
  GroceryArtwork,
  getChainBrandColor,
} from '@/components/CategoryArtwork';
import { CustomItemModal } from '@/components/CustomItemModal';
import { HeroReceipt } from '@/components/HeroReceipt';
import {
  TASHKENT_PRESET_DISTRICTS,
  useAddress,
} from '@/lib/address';
import {
  getBranchCatalog,
  getPricingPolicy,
  getStoreBranches,
  resolveAssetUrl,
} from '@/lib/api';
import { getQtyStep, useCart } from '@/lib/cart';
import { pickLocalizedText, useI18n } from '@/lib/i18n';

export default function HomePage() {
  const { locale, t } = useI18n();
  const {
    selectedAddress,
    hasCustomAddress,
    openAddressModal,
    selectPresetDistrict,
  } = useAddress();
  const {
    storeBranchId: cartBranchId,
    getCatalogItemQty,
    addCatalogItem,
  } = useCart();

  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isCustomModalOpen, setIsCustomModalOpen] = useState<boolean>(false);
  const storesSectionRef = useRef<HTMLElement | null>(null);

  const { data: pricingPolicy = DEFAULT_PRICING_POLICY } = useQuery({
    queryKey: ['pricing-policy'],
    queryFn: getPricingPolicy,
    staleTime: 300_000,
  });

  const {
    data: branches = [],
    isLoading: isLoadingBranches,
    isError: isBranchesError,
    refetch: refetchBranches,
  } = useQuery({
    queryKey: ['branches', selectedAddress.lat, selectedAddress.lng],
    queryFn: () =>
      getStoreBranches({
        lat: selectedAddress.lat,
        lng: selectedAddress.lng,
      }),
  });

  const sortedBranches = useMemo(() => {
    return branches
      .map((branch) => {
        const dist =
          branch.distanceKm ??
          calculateDistanceKm(
            selectedAddress.lat,
            selectedAddress.lng,
            branch.lat,
            branch.lng,
          );
        const fee =
          branch.estimatedDeliveryFee ??
          calculateDeliveryFee(dist, pricingPolicy);
        return {
          ...branch,
          distanceKm: dist,
          estimatedDeliveryFee: fee,
        };
      })
      .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
  }, [branches, selectedAddress.lat, selectedAddress.lng, pricingPolicy]);

  useEffect(() => {
    if (sortedBranches.length === 0) return;

    if (
      selectedBranchId &&
      sortedBranches.some((b) => b.id === selectedBranchId)
    ) {
      return;
    }

    if (
      cartBranchId &&
      sortedBranches.some((b) => b.id === cartBranchId)
    ) {
      setSelectedBranchId(cartBranchId);
      return;
    }

    setSelectedBranchId(sortedBranches[0].id);
  }, [sortedBranches, selectedBranchId, cartBranchId]);

  const activeBranch: StoreBranchDto | null = useMemo(
    () =>
      sortedBranches.find((b) => b.id === selectedBranchId) ??
      sortedBranches[0] ??
      null,
    [sortedBranches, selectedBranchId],
  );

  const { data: catalog, isLoading: isLoadingCatalog } = useQuery({
    queryKey: ['branch-catalog', activeBranch?.id],
    queryFn: () => getBranchCatalog(activeBranch!.id),
    enabled: Boolean(activeBranch?.id),
  });

  const categories = catalog?.categories ?? [];
  const categorySlugById = useMemo(() => {
    const map = new Map<string, string>();
    for (const cat of categories) {
      map.set(cat.id, cat.slug);
    }
    return map;
  }, [categories]);

  const filteredProducts = useMemo(() => {
    const items = catalog?.products ?? [];
    const term = searchQuery.trim().toLowerCase();

    return items.filter((item) => {
      if (
        selectedCategoryId !== 'ALL' &&
        item.product.categoryId !== selectedCategoryId
      ) {
        return false;
      }
      if (!term) return true;
      const hay = [
        item.product.nameUz,
        item.product.nameRu,
        item.product.descriptionUz ?? '',
        item.product.descriptionRu ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(term);
    });
  }, [catalog?.products, selectedCategoryId, searchQuery]);

  const handleSelectBranch = (branch: StoreBranchDto) => {
    setSelectedBranchId(branch.id);
    setSelectedCategoryId('ALL');
    setSearchQuery('');
  };

  const handleHeroCustomCta = () => {
    if (activeBranch) {
      setIsCustomModalOpen(true);
    } else {
      storesSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-5 sm:px-6 lg:pb-12">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {/* Left Main Column */}
        <div className="min-w-0 flex-1 space-y-8">
          {/* Hero: the order as a till receipt */}
          <section className="overflow-hidden rounded-2xl border border-brand-700 bg-surface-card">
            <div className="grid md:grid-cols-12">
              <div className="flex flex-col gap-7 p-6 sm:p-8 md:col-span-7">
                <div className="space-y-4">
                  <h1 className="text-3xl font-bold leading-[1.08] tracking-tight text-brand-700 sm:text-[2.5rem]">
                    {t.hero.titleLead}{' '}
                    <span className="font-serif text-[1.14em] font-semibold italic">
                      {t.hero.titleAccent}
                    </span>
                  </h1>

                  <p className="max-w-xl text-sm leading-relaxed text-stone-600">
                    {t.hero.subtitle}
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={openAddressModal}
                      className="flex min-w-0 cursor-pointer items-center gap-3 rounded-md border border-surface-border bg-white px-3.5 py-2.5 text-left transition-colors hover:border-brand-700"
                    >
                      <MapPin className="h-4 w-4 shrink-0 text-stone-500" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-mono text-[10px] uppercase tracking-wider text-stone-500">
                          {t.nav.deliverTo}
                        </span>
                        <span className="block truncate text-sm font-semibold text-brand-700">
                          {hasCustomAddress
                            ? `${selectedAddress.label} — ${selectedAddress.addressText}`
                            : t.hero.addressPromptTitle}
                        </span>
                      </span>
                    </button>

                    <div className="flex gap-2">
                      <Button
                        variant="accent"
                        size="lg"
                        onClick={openAddressModal}
                        className="flex-1"
                      >
                        {hasCustomAddress
                          ? t.hero.changeAddress
                          : t.hero.chooseOnMap}
                      </Button>
                      <Button
                        variant="outline"
                        size="lg"
                        leftIcon={<FilePlus2 className="h-4 w-4" />}
                        onClick={handleHeroCustomCta}
                      >
                        {t.hero.customListCta}
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 font-mono text-[11px] uppercase tracking-wider text-stone-500">
                      {t.hero.quickDistricts}
                    </span>
                    {TASHKENT_PRESET_DISTRICTS.map((preset) => {
                      const name =
                        locale === 'ru' ? preset.nameRu : preset.nameUz;
                      const active =
                        Math.abs(selectedAddress.lat - preset.lat) < 0.002 &&
                        Math.abs(selectedAddress.lng - preset.lng) < 0.002;
                      return (
                        <button
                          key={preset.key}
                          type="button"
                          onClick={() => selectPresetDistrict(preset, locale)}
                          className={cn(
                            'cursor-pointer rounded-sm border px-2.5 py-1 font-mono text-[11px] uppercase tracking-wide transition-colors',
                            active
                              ? 'border-brand-700 bg-brand-700 text-surface-canvas'
                              : 'border-surface-border text-stone-600 hover:border-brand-700',
                          )}
                        >
                          {name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-center bg-brand-700 px-5 pb-10 pt-8 md:col-span-5 md:py-10">
                <HeroReceipt />
              </div>
            </div>
          </section>

          {/* Store Branches Section */}
          <section ref={storesSectionRef} className="space-y-4">
            <div className="flex items-end justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold tracking-tight text-stone-900 sm:text-xl">
                  {t.stores.sectionTitle}
                </h2>
                <p className="mt-0.5 text-xs text-stone-500">
                  {t.stores.sectionSubtitle}
                </p>
              </div>
              {isBranchesError && (
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                  onClick={() => refetchBranches()}
                >
                  {t.stores.retry}
                </Button>
              )}
            </div>

            {isLoadingBranches ? (
              <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
                {[1, 2, 3].map((idx) => (
                  <CardSkeleton key={idx} rows={2} />
                ))}
              </div>
            ) : isBranchesError ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm font-medium text-rose-800">
                {t.stores.error}
              </div>
            ) : sortedBranches.length === 0 ? (
              <EmptyState
                icon={<Store className="h-6 w-6" />}
                title={t.stores.empty}
              />
            ) : (
              <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
                {sortedBranches.map((branch) => (
                  <StoreBranchCard
                    key={branch.id}
                    branch={branch}
                    isSelected={activeBranch?.id === branch.id}
                    defaultDeliveryFee={pricingPolicy.baseDeliveryFee}
                    onSelect={() => handleSelectBranch(branch)}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Storefront Catalog Section */}
          <section className="space-y-4">
            {!activeBranch ? (
              <EmptyState
                icon={<Store className="h-6 w-6" />}
                title={t.catalog.selectBranchPrompt}
              />
            ) : (
              <>
                {/* Branch Header + Search + Category Showcase */}
                <Card padding="md" className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="inline-block h-2.5 w-2.5"
                          style={{
                            backgroundColor: getChainBrandColor(
                              activeBranch.chain.slug ||
                                activeBranch.chain.name,
                              activeBranch.chain.accentColor,
                            ),
                          }}
                        />
                        <h2 className="text-lg font-extrabold text-stone-900">
                          {activeBranch.chain.name} · {activeBranch.name}
                        </h2>
                      </div>
                      <p className="mt-0.5 text-xs text-stone-500">
                        {t.catalog.title}
                        {typeof activeBranch.productCount === 'number'
                          ? ` (${activeBranch.productCount} ${t.stores.productsCount})`
                          : ''}
                      </p>
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={<FilePlus2 className="h-4 w-4" />}
                      onClick={() => setIsCustomModalOpen(true)}
                    >
                      {t.catalog.addCustomItemCta}
                    </Button>
                  </div>

                  {/* Live Search */}
                  <Input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.catalog.searchPlaceholder}
                    leftIcon={<Search className="h-4 w-4" />}
                    className="bg-surface-canvas focus:bg-white"
                  />

                  {/* Category Showcase Strip */}
                  {categories.length > 0 && (
                    <div className="no-scrollbar flex items-stretch gap-2.5 overflow-x-auto pb-1">
                      <button
                        type="button"
                        onClick={() => setSelectedCategoryId('ALL')}
                        className={cn(
                          'flex shrink-0 items-center gap-2.5 rounded-2xl border px-3.5 py-2 text-xs font-bold transition cursor-pointer',
                          selectedCategoryId === 'ALL'
                            ? 'border-brand-600 bg-brand-600 text-white shadow-sm'
                            : 'border-surface-border bg-surface-canvas text-stone-700 hover:border-brand-300 hover:bg-white',
                        )}
                      >
                        <span
                          className={cn(
                            'flex h-8 w-8 items-center justify-center rounded-xl',
                            selectedCategoryId === 'ALL'
                              ? 'bg-white/20 text-white'
                              : 'bg-white text-brand-700 shadow-sm',
                          )}
                        >
                          <ShoppingBasket className="h-4 w-4" />
                        </span>
                        <span>{t.catalog.allCategories}</span>
                      </button>

                      {categories.map((cat) => {
                        const catName = pickLocalizedText(
                          cat.nameUz,
                          cat.nameRu,
                          locale,
                        );
                        const isActive = selectedCategoryId === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setSelectedCategoryId(cat.id)}
                            className={cn(
                              'flex shrink-0 cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold transition-colors',
                              isActive
                                ? 'border-brand-700 bg-brand-700 text-surface-canvas'
                                : 'border-surface-border bg-surface-card text-stone-700 hover:border-brand-700',
                            )}
                          >
                            <GroceryArtwork
                              variant="icon"
                              categorySlug={cat.slug}
                              alt={catName}
                              iconSize="sm"
                              className="h-4 w-4 bg-transparent"
                            />
                            <span className="whitespace-nowrap">{catName}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </Card>

                {/* Prominent Custom Free-Text List Banner */}
                <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-dashed border-stone-400 bg-surface-card p-4 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-surface-border bg-surface-muted text-brand-700">
                      <FilePlus2 className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-extrabold text-stone-900">
                        {t.catalog.addCustomItemCta}
                      </p>
                      <p className="mt-0.5 text-xs text-stone-600">
                        {t.catalog.addCustomItemSubtitle}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<Plus className="h-3.5 w-3.5" />}
                    onClick={() => setIsCustomModalOpen(true)}
                    className="shrink-0"
                  >
                    {t.customItem.badge}
                  </Button>
                </div>

                {/* Product Catalog Grid */}
                {isLoadingCatalog ? (
                  <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <CardSkeleton key={n} rows={2} />
                    ))}
                  </div>
                ) : filteredProducts.length === 0 ? (
                  <EmptyState
                    icon={<ShoppingBasket className="h-6 w-6" />}
                    title={t.catalog.empty}
                    description={t.catalog.emptyTip}
                    action={
                      <Button
                        variant="accent"
                        size="md"
                        leftIcon={<FilePlus2 className="h-4 w-4" />}
                        onClick={() => setIsCustomModalOpen(true)}
                      >
                        {t.catalog.addCustomItemCta}
                      </Button>
                    }
                  />
                ) : (
                  <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
                    {filteredProducts.map((item) => {
                      const catSlug =
                        item.product.category?.slug ??
                        categorySlugById.get(item.product.categoryId) ??
                        null;
                      return (
                        <ProductCard
                          key={item.id}
                          item={item}
                          categorySlug={catSlug}
                          branch={activeBranch}
                          qtyInCart={
                            cartBranchId === activeBranch.id
                              ? getCatalogItemQty(item.id)
                              : 0
                          }
                          onAdd={(delta) =>
                            addCatalogItem(activeBranch, item, delta)
                          }
                        />
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </section>
        </div>

        {/* Sticky Desktop Cart Sidebar */}
        <aside className="hidden lg:block lg:w-[375px] lg:shrink-0 xl:w-[395px]">
          <div className="sticky top-[77px] flex max-h-[calc(100vh-96px)] flex-col overflow-hidden rounded-2xl border border-surface-border bg-surface-card">
            <CartPanel
              pricingPolicy={pricingPolicy}
              onOpenCustomItem={
                activeBranch ? () => setIsCustomModalOpen(true) : undefined
              }
            />
          </div>
        </aside>
      </div>

      {/* Mobile Floating Cart Bar & Drawer */}
      <MobileCartDrawer
        pricingPolicy={pricingPolicy}
        onOpenCustomItem={
          activeBranch ? () => setIsCustomModalOpen(true) : undefined
        }
      />

      {/* Custom Free-Text Item Modal */}
      <CustomItemModal
        isOpen={isCustomModalOpen}
        onClose={() => setIsCustomModalOpen(false)}
        branch={activeBranch}
      />
    </div>
  );
}

function StoreBranchCard({
  branch,
  isSelected,
  defaultDeliveryFee,
  onSelect,
}: {
  branch: StoreBranchDto;
  isSelected: boolean;
  defaultDeliveryFee: number;
  onSelect: () => void;
}) {
  const { locale, t } = useI18n();
  const [logoFailed, setLogoFailed] = useState(false);

  const accent = getChainBrandColor(
    branch.chain.slug || branch.chain.name,
    branch.chain.accentColor,
  );
  const logoUrl = resolveAssetUrl(branch.chain.logoUrl);

  return (
    <Card
      interactive={!isSelected}
      className={cn(
        'group relative flex flex-col justify-between overflow-hidden text-left',
        isSelected && 'border-brand-700 bg-white',
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        className="flex flex-1 cursor-pointer flex-col justify-between p-4 text-left"
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {logoUrl && !logoFailed ? (
                <img
                  src={logoUrl}
                  alt={branch.chain.name}
                  onError={() => setLogoFailed(true)}
                  className="h-7 w-7 rounded-sm border border-surface-border bg-white object-contain p-0.5"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0"
                  style={{ backgroundColor: accent }}
                />
              )}
              <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-stone-600">
                {branch.chain.name}
              </span>
            </div>

            {isSelected && (
              <Badge variant="brand" size="sm">
                <CheckCircle2 className="h-3 w-3" />
                {t.stores.selectedBadge}
              </Badge>
            )}
          </div>

          <h3 className="mt-3 text-sm font-semibold text-brand-700">
            {branch.name}
          </h3>
          <p className="mt-0.5 line-clamp-1 text-xs text-stone-500">
            {branch.addressText}
          </p>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-surface-border/80 pt-2.5 text-[11px]">
          <Badge variant="neutral" size="sm">
            <MapPin className="h-3 w-3" />
            {(branch.distanceKm ?? 0).toFixed(1)} {t.stores.kmAway}
          </Badge>
          <Badge variant="neutral" size="sm">
            <Truck className="h-3 w-3" />
            {formatUzs(
              branch.estimatedDeliveryFee ?? defaultDeliveryFee,
              locale,
            )}
          </Badge>
          <span className="inline-flex items-center gap-1 pl-0.5 font-medium text-stone-500">
            <Clock className="h-3 w-3" />
            {branch.workingHours}
          </span>
        </div>
      </button>
    </Card>
  );
}

function ProductCard({
  item,
  categorySlug,
  branch,
  qtyInCart,
  onAdd,
}: {
  item: StoreProductDto;
  categorySlug: string | null;
  branch: StoreBranchDto;
  qtyInCart: number;
  onAdd: (delta?: number) => void;
}) {
  const { locale, t } = useI18n();
  const title = pickLocalizedText(
    item.product.nameUz,
    item.product.nameRu,
    locale,
  );
  const desc = pickLocalizedText(
    item.product.descriptionUz,
    item.product.descriptionRu,
    locale,
  );
  const step = getQtyStep(item.product.unit);
  const unitLabel = UNIT_LABELS[item.product.unit][locale];

  return (
    <Card
      data-branch-id={branch.id}
      interactive={item.inStock}
      padding="sm"
      className={cn(
        'flex flex-col justify-between gap-3',
        !item.inStock
          ? 'opacity-60'
          : qtyInCart > 0
            ? 'border-brand-700 bg-white'
            : '',
      )}
    >
      <div className="flex items-start gap-3">
        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-md border border-surface-border">
          <GroceryArtwork
            primaryUrl={item.product.imageUrl}
            categorySlug={categorySlug}
            alt={title}
          />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-brand-700">
            {title}
          </h3>
          {desc && (
            <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-stone-500">
              {desc}
            </p>
          )}
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="flex items-baseline justify-between gap-2 border-t border-dashed border-stone-300 pt-2.5">
          <span className="num text-sm font-semibold text-brand-700">
            {formatUzs(item.estimatedPrice, locale)}
          </span>
          <span className="font-mono text-[11px] uppercase text-stone-500">
            / {unitLabel}
          </span>
        </div>

        {!item.inStock ? (
          <Button variant="secondary" size="sm" fullWidth disabled>
            {t.catalog.outOfStock}
          </Button>
        ) : qtyInCart > 0 ? (
          <div className="flex items-center justify-between rounded-md border border-brand-700 bg-white">
            <button
              type="button"
              onClick={() => onAdd(-step)}
              className="flex h-8 w-9 cursor-pointer items-center justify-center text-brand-700 transition-colors hover:bg-surface-muted"
              aria-label="Decrease quantity"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="num text-xs font-semibold text-brand-700">
              {qtyInCart} {unitLabel}
            </span>
            <button
              type="button"
              onClick={() => onAdd(step)}
              className="flex h-8 w-9 cursor-pointer items-center justify-center bg-brand-700 text-surface-canvas transition-colors hover:bg-brand-800"
              aria-label="Increase quantity"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <Button
            variant="primary"
            size="sm"
            fullWidth
            leftIcon={<Plus className="h-3.5 w-3.5" />}
            onClick={() => onAdd(step)}
          >
            {t.catalog.addToCart}
          </Button>
        )}
      </div>
    </Card>
  );
}
