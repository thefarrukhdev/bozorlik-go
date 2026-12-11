'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AdminProductDto,
  CategoryDto,
  formatUzs,
  ProductUnit,
  UNIT_LABELS,
} from '@bozorlik/shared';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  EmptyState,
  Input,
  Modal,
  ProtectedImage,
  Select,
  Textarea,
  useToast,
  cn,
} from '@bozorlik/ui';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  FolderPlus,
  Loader2,
  Package,
  Plus,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  adminApi,
  CreateCategoryPayload,
  CreateProductPayload,
  CsvImportResultDto,
  getStoredAccessToken,
  resolveAssetUrl,
} from '@/lib/api';
import { getErrorMessage, slugify } from '@/lib/format';
import { useI18n } from '@/lib/i18n';

const ALL_UNITS = Object.values(ProductUnit) as ProductUnit[];

function buildSampleCsv(categories: CategoryDto[]): string {
  const cat1 = categories[0]?.slug || 'meva-sabzavotlar';
  const cat2 = categories[1]?.slug || 'sut-nonushta';
  const cat3 = categories[2]?.slug || 'non-pishiriqlar';
  return [
    'nameUz,nameRu,categorySlug,unit,price,sku',
    `Qizil olma (Simirenko),Яблоки красные,${cat1},KG,18000,SKU-APPL-001`,
    `Yangi pomidor,Помидоры свежие,${cat1},KG,24000,SKU-TOM-002`,
    `Sut Musaffo 1L 3.2%,Молоко Musaffo 1л 3.2%,${cat2},LITER,15500,SKU-MILK-003`,
    `Non Toshkent patir,Лепешка Ташкентская,${cat3},PIECE,6000,SKU-BRD-004`,
    `Kungaboqar yog‘i 1L,Масло подсолнечное 1л,${cat3},LITER,23000,SKU-OIL-005`,
  ].join('\n');
}

function parseCsvPreview(csv: string): { headers: string[]; rows: string[][] } {
  const lines = csv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { headers: [], rows: [] };
  const splitRow = (line: string) =>
    line.split(',').map((cell) => cell.trim().replace(/^"|"$/g, ''));
  return {
    headers: splitRow(lines[0]),
    rows: lines.slice(1).map(splitRow),
  };
}

export default function CatalogPage() {
  const { locale, t } = useI18n();
  const toast = useToast();
  const queryClient = useQueryClient();

  // Filters
  const [branchFilter, setBranchFilter] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [search, setSearch] = useState('');

  // Category modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catNameUz, setCatNameUz] = useState('');
  const [catNameRu, setCatNameRu] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catSlugTouched, setCatSlugTouched] = useState(false);
  const [catSortOrder, setCatSortOrder] = useState('1');

  // Product modal
  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<AdminProductDto | null>(null);
  const [prodCategoryId, setProdCategoryId] = useState('');
  const [prodNameUz, setProdNameUz] = useState('');
  const [prodNameRu, setProdNameRu] = useState('');
  const [prodDescUz, setProdDescUz] = useState('');
  const [prodDescRu, setProdDescRu] = useState('');
  const [prodUnit, setProdUnit] = useState<ProductUnit>(ProductUnit.PIECE);
  const [prodSku, setProdSku] = useState('');
  const [prodImageUrl, setProdImageUrl] = useState('');
  const [prodActive, setProdActive] = useState(true);
  const [offeringBranchId, setOfferingBranchId] = useState('');
  const [offeringPrice, setOfferingPrice] = useState('');
  const [offeringInStock, setOfferingInStock] = useState(true);

  // CSV Bulk Import state
  const [csvBranchId, setCsvBranchId] = useState('');
  const [csvText, setCsvText] = useState('');
  const [csvResult, setCsvResult] = useState<CsvImportResultDto | null>(null);

  const branchesQuery = useQuery({
    queryKey: ['admin', 'stores', 'branches'],
    queryFn: () => adminApi.getBranches(),
  });

  const categoriesQuery = useQuery({
    queryKey: ['admin', 'catalog', 'categories'],
    queryFn: () => adminApi.getCategories(),
  });

  const productsQuery = useQuery({
    queryKey: [
      'admin',
      'catalog',
      'products',
      { branchId: branchFilter, categoryId: categoryFilter, search },
    ],
    queryFn: () =>
      adminApi.getProducts({
        branchId: branchFilter || undefined,
        categoryId: categoryFilter || undefined,
        search: search || undefined,
      }),
  });

  const branches = branchesQuery.data ?? [];
  const categories = categoriesQuery.data ?? [];

  const filteredProducts = useMemo(() => {
    const raw = productsQuery.data ?? [];
    const q = search.trim().toLowerCase();
    return raw.filter((p) => {
      if (categoryFilter && p.categoryId !== categoryFilter) return false;
      if (
        branchFilter &&
        !p.storeOfferings?.some((o) => o.branchId === branchFilter)
      ) {
        return false;
      }
      if (q) {
        const hay = `${p.nameUz} ${p.nameRu} ${p.sku ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [productsQuery.data, branchFilter, categoryFilter, search]);

  const csvPreview = useMemo(() => parseCsvPreview(csvText), [csvText]);

  const createCategoryMutation = useMutation({
    mutationFn: (payload: CreateCategoryPayload) => adminApi.createCategory(payload),
    onSuccess: () => {
      toast.success(t('actionSuccess'));
      void queryClient.invalidateQueries({
        queryKey: ['admin', 'catalog', 'categories'],
      });
      setCatModalOpen(false);
      setCatNameUz('');
      setCatNameRu('');
      setCatSlug('');
      setCatSlugTouched(false);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const uploadProdImageMutation = useMutation({
    mutationFn: (file: File) => adminApi.uploadFile(file),
    onSuccess: (res) => {
      setProdImageUrl(res.url);
      toast.success(t('actionSuccess'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const saveProductMutation = useMutation({
    mutationFn: async (payload: CreateProductPayload) => {
      if (editingProduct) {
        return adminApi.updateProduct(editingProduct.id, payload);
      }
      return adminApi.createProduct(payload);
    },
    onSuccess: () => {
      toast.success(t('actionSuccess'));
      void queryClient.invalidateQueries({
        queryKey: ['admin', 'catalog', 'products'],
      });
      setProdModalOpen(false);
      setEditingProduct(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const importCsvMutation = useMutation({
    mutationFn: (payload: { branchId: string; csv: string }) =>
      adminApi.importCsv(payload),
    onSuccess: (res) => {
      setCsvResult(res);
      const createdCount = res.created ?? res.importedCount ?? res.imported ?? 0;
      const updatedCount = res.updated ?? res.updatedCount ?? 0;
      toast.showToast(
        `${t('csvImported')}: ${createdCount}, ${t('csvUpdated')}: ${updatedCount}`,
        res.errors?.length ? 'warning' : 'success',
      );
      void queryClient.invalidateQueries({
        queryKey: ['admin', 'catalog', 'products'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['admin', 'stores', 'branches'],
      });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  function openCreateProductModal() {
    setEditingProduct(null);
    setProdCategoryId(categoryFilter || categories[0]?.id || '');
    setProdNameUz('');
    setProdNameRu('');
    setProdDescUz('');
    setProdDescRu('');
    setProdUnit(ProductUnit.PIECE);
    setProdSku('');
    setProdImageUrl('');
    setProdActive(true);
    setOfferingBranchId(branchFilter || branches[0]?.id || '');
    setOfferingPrice('');
    setOfferingInStock(true);
    setProdModalOpen(true);
  }

  function openEditProductModal(product: AdminProductDto) {
    setEditingProduct(product);
    setProdCategoryId(product.categoryId);
    setProdNameUz(product.nameUz);
    setProdNameRu(product.nameRu);
    setProdDescUz(product.descriptionUz ?? '');
    setProdDescRu(product.descriptionRu ?? '');
    setProdUnit(product.unit);
    setProdSku(product.sku ?? '');
    setProdImageUrl(product.imageUrl ?? '');
    setProdActive(product.isActive);

    const targetBranch =
      branchFilter || product.storeOfferings?.[0]?.branchId || branches[0]?.id || '';
    setOfferingBranchId(targetBranch);
    const existing = product.storeOfferings?.find((o) => o.branchId === targetBranch);
    setOfferingPrice(existing ? String(existing.estimatedPrice) : '');
    setOfferingInStock(existing ? existing.inStock : true);
    setProdModalOpen(true);
  }

  function handleOfferingBranchChange(nextBranchId: string) {
    setOfferingBranchId(nextBranchId);
    if (editingProduct) {
      const existing = editingProduct.storeOfferings?.find(
        (o) => o.branchId === nextBranchId,
      );
      if (existing) {
        setOfferingPrice(String(existing.estimatedPrice));
        setOfferingInStock(existing.inStock);
      } else {
        setOfferingPrice('');
        setOfferingInStock(true);
      }
    }
  }

  function handleCsvFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvText(reader.result);
        setCsvResult(null);
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  }

  function handleDownloadTemplate() {
    const sample = buildSampleCsv(categories);
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'bozorlik_catalog_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            {t('catalogTitle')}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
            {t('catalogSubtitle')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setCatModalOpen(true)}
            leftIcon={<FolderPlus className="h-3.5 w-3.5" />}
          >
            {t('newCategoryBtn').replace(/^\+\s*/, '')}
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={openCreateProductModal}
            disabled={categories.length === 0}
            leftIcon={<Plus className="h-3.5 w-3.5" />}
          >
            {t('newProductBtn').replace(/^\+\s*/, '')}
          </Button>
        </div>
      </div>

      {/* Categories Strip */}
      <Card padding="sm" className="space-y-2.5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          {t('categoriesTitle')} ({categories.length})
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('')}
            className={cn(
              'rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer',
              categoryFilter === ''
                ? 'border-brand-700 bg-brand-700 text-white shadow-xs'
                : 'border-surface-border bg-surface-canvas text-slate-600 hover:bg-surface-muted',
            )}
          >
            {t('allCategories')}
          </button>
          {categories.map((cat) => {
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(active ? '' : cat.id)}
                className={cn(
                  'rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                  active
                    ? 'border-brand-600 bg-brand-600 text-white shadow-xs'
                    : 'border-surface-border bg-surface-canvas text-slate-700 hover:bg-surface-muted',
                )}
              >
                {locale === 'ru' ? cat.nameRu : cat.nameUz}{' '}
                <span className="font-mono text-[10px] opacity-70">({cat.slug})</span>
              </button>
            );
          })}
        </div>
      </Card>

      {/* CSV Bulk Import Panel */}
      <Card className="border-brand-200 overflow-hidden">
        <CardHeader className="flex-wrap bg-brand-50/45 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white shadow-xs">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">{t('csvTitle')}</h2>
              <p className="mt-0.5 text-xs text-slate-500">{t('csvSubtitle')}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<Sparkles className="h-3.5 w-3.5 text-amber-600" />}
              className="border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
              onClick={() => {
                setCsvText(buildSampleCsv(categories));
                setCsvResult(null);
                if (!csvBranchId && branches[0]) setCsvBranchId(branches[0].id);
              }}
            >
              {t('csvFillSample')}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<Download className="h-3.5 w-3.5" />}
              onClick={handleDownloadTemplate}
            >
              {t('csvDownloadTemplate')}
            </Button>

            <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-surface-border bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-surface-muted">
              <Upload className="h-3.5 w-3.5" />
              <span>{t('csvUploadFile')}</span>
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={handleCsvFileUpload}
              />
            </label>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 p-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="space-y-1.5 lg:col-span-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">
                  {t('csvTextareaLabel')}
                </label>
                {csvPreview.rows.length > 0 ? (
                  <Badge variant="brand" className="font-mono">
                    {csvPreview.rows.length} {t('csvPreviewRows')}
                  </Badge>
                ) : null}
              </div>
              <Textarea
                rows={6}
                value={csvText}
                onChange={(e) => {
                  setCsvText(e.target.value);
                  setCsvResult(null);
                }}
                placeholder="nameUz,nameRu,categorySlug,unit,price,sku&#10;Qizil olma,Яблоки красные,sabzavot-meva,KG,18000,SKU-001"
                className="bg-surface-canvas font-mono text-xs"
              />
            </div>

            <div className="flex flex-col justify-between space-y-3 rounded-2xl border border-surface-border bg-surface-canvas p-4">
              <div className="space-y-2.5">
                <Select
                  label={t('csvTargetBranch')}
                  required
                  value={csvBranchId}
                  onChange={(e) => setCsvBranchId(e.target.value)}
                  className="py-2 text-xs"
                >
                  <option value="">{t('csvSelectBranchFirst')}</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.chain?.name} — {b.name}
                    </option>
                  ))}
                </Select>

                {csvPreview.rows.length > 0 ? (
                  <div className="max-h-28 overflow-auto rounded-xl border border-surface-border bg-white p-2.5">
                    <div className="mb-1 font-mono text-[10px] font-semibold text-slate-400">
                      Preview ({Math.min(3, csvPreview.rows.length)} /{' '}
                      {csvPreview.rows.length})
                    </div>
                    {csvPreview.rows.slice(0, 3).map((row, idx) => (
                      <div
                        key={idx}
                        className="truncate border-t border-surface-border py-1 font-mono text-[11px] text-slate-700"
                      >
                        {row.join(' | ')}
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>

              <Button
                type="button"
                variant="primary"
                size="md"
                fullWidth
                disabled={!csvBranchId || !csvText.trim()}
                loading={importCsvMutation.isPending}
                onClick={() =>
                  importCsvMutation.mutate({
                    branchId: csvBranchId,
                    csv: csvText,
                  })
                }
              >
                {importCsvMutation.isPending ? t('csvImporting') : t('csvSubmitBtn')}
              </Button>
            </div>
          </div>

          {/* CSV Import Summary */}
          {csvResult ? (
            <div className="space-y-2 rounded-2xl border border-surface-border bg-surface-canvas p-3.5">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span className="font-bold text-slate-900">{t('csvResultTitle')}:</span>
                <Badge variant="success">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>
                    {t('csvImported')}:{' '}
                    {csvResult.created ?? csvResult.importedCount ?? csvResult.imported ?? 0}
                  </span>
                </Badge>
                <Badge variant="info">
                  {t('csvUpdated')}:{' '}
                  {csvResult.updated ?? csvResult.updatedCount ?? 0}
                </Badge>
                {csvResult.offeringsUpserted !== undefined ? (
                  <Badge variant="brand">
                    SKU/Branch: {csvResult.offeringsUpserted}
                  </Badge>
                ) : null}
                <Badge variant={csvResult.errors?.length ? 'danger' : 'neutral'}>
                  <AlertCircle className="h-3.5 w-3.5" />
                  <span>
                    {t('csvErrors')}: {csvResult.errors?.length ?? 0}
                  </span>
                </Badge>
              </div>
              {csvResult.errors && csvResult.errors.length > 0 ? (
                <ul className="max-h-36 space-y-1 overflow-y-auto rounded-xl border border-rose-200 bg-rose-50 p-2.5 font-mono text-[11px] text-rose-700">
                  {csvResult.errors.map((errItem, idx) => (
                    <li key={idx}>
                      {typeof errItem === 'string'
                        ? errItem
                        : `Row ${errItem.rowNumber ?? errItem.row ?? errItem.line ?? idx + 1}: ${errItem.message ?? errItem.error ?? JSON.stringify(errItem)}`}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Product Filter & Search Bar */}
      <Card padding="sm" className="flex flex-wrap items-center gap-3">
        <div className="min-w-[220px] flex-1">
          <Input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('searchProductsPlaceholder')}
            leftIcon={<Search className="h-4 w-4" />}
            className="py-2 text-xs"
          />
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-500">{t('filterByBranch')}</span>
          <div className="w-56">
            <Select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="py-2 text-xs"
            >
              <option value="">{t('allBranches')}</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.chain?.name} — {b.name}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Card>

      {/* Products Table */}
      <Card className="overflow-hidden">
        {productsQuery.isLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-brand-700" />
            <span>{t('loading')}</span>
          </div>
        ) : productsQuery.isError ? (
          <div className="bg-rose-50 p-4 text-xs text-rose-700">
            {getErrorMessage(productsQuery.error, t('errorLoad'))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Package className="h-5 w-5" />}
              title={t('noData')}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-surface-border bg-surface-canvas text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">{t('productCol')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('categoryCol')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('unitCol')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('skuCol')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('offeringsCol')}</th>
                  <th className="px-4 py-2.5 text-right font-semibold" />
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {filteredProducts.map((product) => (
                  <tr
                    key={product.id}
                    className="align-top transition-colors hover:bg-surface-canvas/70"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-surface-border bg-surface-canvas">
                          {product.imageUrl ? (
                            <ProtectedImage
                              src={product.imageUrl}
                              alt={product.nameUz}
                              resolveUrl={resolveAssetUrl}
                              getAccessToken={getStoredAccessToken}
                              enableLightbox={false}
                              className="h-full w-full rounded-none border-0 bg-transparent"
                              fallback={<Package className="h-4 w-4 text-slate-400" />}
                            />
                          ) : (
                            <Package className="h-4 w-4 text-slate-400" />
                          )}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900">
                            {locale === 'ru' ? product.nameRu : product.nameUz}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {locale === 'ru' ? product.nameUz : product.nameRu}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-slate-700">
                      {product.category
                        ? locale === 'ru'
                          ? product.category.nameRu
                          : product.category.nameUz
                        : '—'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-slate-600">
                      {UNIT_LABELS[product.unit]?.[locale] ?? product.unit}
                    </td>
                    <td className="px-3 py-3 font-mono text-[11px] text-slate-500">
                      {product.sku || '—'}
                    </td>
                    <td className="px-3 py-3">
                      {product.storeOfferings && product.storeOfferings.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {product.storeOfferings
                            .filter(
                              (off) => !branchFilter || off.branchId === branchFilter,
                            )
                            .map((off) => (
                              <Badge
                                key={off.id}
                                variant={off.inStock ? 'success' : 'danger'}
                                className={cn(
                                  'tabular-nums',
                                  !off.inStock && 'line-through',
                                )}
                              >
                                <span className="font-medium">{off.branchName}:</span>
                                <span className="font-bold">
                                  {formatUzs(off.estimatedPrice, locale)}
                                </span>
                              </Badge>
                            ))}
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        leftIcon={<Edit3 className="h-3 w-3" />}
                        onClick={() => openEditProductModal(product)}
                      >
                        {t('edit')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Create Category Modal */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={t('newCategoryBtn').replace(/^\+\s*/, '')}
        maxWidth="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCatModalOpen(false)}
            >
              {t('cancel')}
            </Button>
            <Button
              type="submit"
              form="create-category-form"
              variant="primary"
              size="sm"
              loading={createCategoryMutation.isPending}
            >
              {t('create')}
            </Button>
          </div>
        }
      >
        <form
          id="create-category-form"
          onSubmit={(e) => {
            e.preventDefault();
            createCategoryMutation.mutate({
              nameUz: catNameUz.trim(),
              nameRu: catNameRu.trim(),
              slug: catSlug.trim() || slugify(catNameUz),
              sortOrder: Number(catSortOrder) || 0,
            });
          }}
          className="space-y-4"
        >
          <Input
            label={t('categoryNameUz')}
            type="text"
            required
            value={catNameUz}
            onChange={(e) => {
              const val = e.target.value;
              setCatNameUz(val);
              if (!catSlugTouched) setCatSlug(slugify(val));
            }}
            placeholder="Sabzavot va mevalar"
          />
          <Input
            label={t('categoryNameRu')}
            type="text"
            required
            value={catNameRu}
            onChange={(e) => setCatNameRu(e.target.value)}
            placeholder="Овощи и фрукты"
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label={t('categorySlug')}
              type="text"
              required
              value={catSlug}
              onChange={(e) => {
                setCatSlugTouched(true);
                setCatSlug(e.target.value);
              }}
              placeholder="sabzavot-meva"
              className="font-mono"
            />
            <Input
              label={t('categorySort')}
              type="number"
              value={catSortOrder}
              onChange={(e) => setCatSortOrder(e.target.value)}
              className="font-mono"
            />
          </div>
        </form>
      </Modal>

      {/* Create / Edit Product Modal */}
      <Modal
        open={prodModalOpen}
        onClose={() => setProdModalOpen(false)}
        title={
          editingProduct
            ? `${t('edit')}: ${editingProduct.nameUz}`
            : t('newProductBtn').replace(/^\+\s*/, '')
        }
        maxWidth="xl"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setProdModalOpen(false)}
            >
              {t('cancel')}
            </Button>
            <Button
              type="submit"
              form="save-product-form"
              variant="primary"
              size="sm"
              loading={saveProductMutation.isPending}
            >
              {t('save')}
            </Button>
          </div>
        }
      >
        <form
          id="save-product-form"
          onSubmit={(e) => {
            e.preventDefault();
            const payload: CreateProductPayload = {
              categoryId: prodCategoryId,
              nameUz: prodNameUz.trim(),
              nameRu: prodNameRu.trim(),
              descriptionUz: prodDescUz.trim() || null,
              descriptionRu: prodDescRu.trim() || null,
              unit: prodUnit,
              sku: prodSku.trim() || null,
              imageUrl: prodImageUrl.trim() || null,
              isActive: prodActive,
            };
            if (offeringBranchId && offeringPrice !== '') {
              const priceInt = Math.max(1, Math.round(Number(offeringPrice)));
              payload.storeOfferings = [
                {
                  branchId: offeringBranchId,
                  estimatedPrice: priceInt,
                  inStock: offeringInStock,
                },
              ];
            }
            saveProductMutation.mutate(payload);
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label={t('productNameUz')}
              type="text"
              required
              value={prodNameUz}
              onChange={(e) => setProdNameUz(e.target.value)}
            />
            <Input
              label={t('productNameRu')}
              type="text"
              required
              value={prodNameRu}
              onChange={(e) => setProdNameRu(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Select
              label={t('categoryCol')}
              required
              value={prodCategoryId}
              onChange={(e) => setProdCategoryId(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {locale === 'ru' ? c.nameRu : c.nameUz}
                </option>
              ))}
            </Select>
            <Select
              label={t('unitCol')}
              required
              value={prodUnit}
              onChange={(e) => setProdUnit(e.target.value as ProductUnit)}
            >
              {ALL_UNITS.map((u) => (
                <option key={u} value={u}>
                  {UNIT_LABELS[u][locale]} ({u})
                </option>
              ))}
            </Select>
            <Input
              label={t('skuCol')}
              type="text"
              value={prodSku}
              onChange={(e) => setProdSku(e.target.value)}
              placeholder="SKU-001"
              className="font-mono"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label={t('productDescUz')}
              type="text"
              value={prodDescUz}
              onChange={(e) => setProdDescUz(e.target.value)}
            />
            <Input
              label={t('productDescRu')}
              type="text"
              value={prodDescRu}
              onChange={(e) => setProdDescRu(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              {t('productImageUrl')}
            </label>
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <Input
                  type="text"
                  value={prodImageUrl}
                  onChange={(e) => setProdImageUrl(e.target.value)}
                  placeholder="/uploads/..."
                />
              </div>
              <label className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-surface-border bg-surface-canvas px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-surface-muted">
                {uploadProdImageMutation.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                <span>{t('uploadImageBtn')}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) uploadProdImageMutation.mutate(file);
                  }}
                />
              </label>
            </div>
          </div>

          {/* Branch Offering Price & Stock */}
          <div className="space-y-3 rounded-2xl border border-surface-border bg-surface-canvas p-4">
            <div className="text-xs font-bold text-slate-800">
              {t('branchOfferingSection')}
            </div>
            <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-3">
              <Select
                label={t('targetBranch')}
                value={offeringBranchId}
                onChange={(e) => handleOfferingBranchChange(e.target.value)}
              >
                <option value="">—</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.chain?.name} — {b.name}
                  </option>
                ))}
              </Select>
              <Input
                label={t('estimatedPriceLabel')}
                type="number"
                min="0"
                step="100"
                value={offeringPrice}
                onChange={(e) => setOfferingPrice(e.target.value)}
                placeholder="15000"
                className="font-mono"
              />
              <label className="flex cursor-pointer select-none items-center gap-2 py-2.5 text-xs">
                <input
                  type="checkbox"
                  checked={offeringInStock}
                  onChange={(e) => setOfferingInStock(e.target.checked)}
                  className="h-4 w-4 rounded border-surface-border text-brand-700 focus:ring-brand-500"
                />
                <span className="font-semibold text-slate-800">
                  {t('inStockLabel')}
                </span>
              </label>
            </div>
          </div>

          <label className="flex cursor-pointer select-none items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={prodActive}
              onChange={(e) => setProdActive(e.target.checked)}
              className="h-4 w-4 rounded border-surface-border text-brand-700 focus:ring-brand-500"
            />
            <span className="font-semibold text-slate-800">{t('active')}</span>
          </label>
        </form>
      </Modal>
    </div>
  );
}
