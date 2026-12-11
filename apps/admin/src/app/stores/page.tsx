'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { StoreBranchDto, StoreChainDto } from '@bozorlik/shared';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Modal,
  ProtectedImage,
  Select,
  useToast,
  cn,
} from '@bozorlik/ui';
import {
  Clock,
  Edit3,
  Loader2,
  MapPin,
  Plus,
  Store,
  Upload,
} from 'lucide-react';
import {
  adminApi,
  CreateBranchPayload,
  CreateChainPayload,
  getStoredAccessToken,
  resolveAssetUrl,
} from '@/lib/api';
import { getErrorMessage, slugify } from '@/lib/format';
import { useI18n } from '@/lib/i18n';

export default function StoresPage() {
  const { t } = useI18n();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [chainFilter, setChainFilter] = useState<string>('ALL');

  // Chain modal state
  const [chainModalOpen, setChainModalOpen] = useState(false);
  const [chainName, setChainName] = useState('');
  const [chainSlug, setChainSlug] = useState('');
  const [chainSlugTouched, setChainSlugTouched] = useState(false);
  const [chainColor, setChainColor] = useState('#0F5132');
  const [chainLogoUrl, setChainLogoUrl] = useState('');

  // Branch modal state
  const [branchModalOpen, setBranchModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<StoreBranchDto | null>(null);
  const [branchChainId, setBranchChainId] = useState('');
  const [branchName, setBranchName] = useState('');
  const [branchAddress, setBranchAddress] = useState('');
  const [branchLat, setBranchLat] = useState('41.311081');
  const [branchLng, setBranchLng] = useState('69.240562');
  const [branchHours, setBranchHours] = useState('08:00 - 23:00');
  const [branchActive, setBranchActive] = useState(true);

  const chainsQuery = useQuery({
    queryKey: ['admin', 'stores', 'chains'],
    queryFn: () => adminApi.getChains(),
  });

  const branchesQuery = useQuery({
    queryKey: ['admin', 'stores', 'branches'],
    queryFn: () => adminApi.getBranches(),
  });

  const chains = chainsQuery.data ?? [];
  const branches = branchesQuery.data ?? [];

  const filteredBranches = useMemo(() => {
    if (chainFilter === 'ALL') return branches;
    return branches.filter((b) => b.chainId === chainFilter);
  }, [branches, chainFilter]);

  const branchCountByChain = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of branches) {
      map.set(b.chainId, (map.get(b.chainId) ?? 0) + 1);
    }
    return map;
  }, [branches]);

  const uploadLogoMutation = useMutation({
    mutationFn: (file: File) => adminApi.uploadFile(file),
    onSuccess: (res) => {
      setChainLogoUrl(res.url);
      toast.success(t('actionSuccess'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const createChainMutation = useMutation({
    mutationFn: (payload: CreateChainPayload) => adminApi.createChain(payload),
    onSuccess: () => {
      toast.success(t('actionSuccess'));
      void queryClient.invalidateQueries({ queryKey: ['admin', 'stores', 'chains'] });
      setChainModalOpen(false);
      setChainName('');
      setChainSlug('');
      setChainSlugTouched(false);
      setChainLogoUrl('');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const saveBranchMutation = useMutation({
    mutationFn: async (payload: CreateBranchPayload) => {
      if (editingBranch) {
        const { chainId: _chainId, ...updatePayload } = payload;
        return adminApi.updateBranch(editingBranch.id, updatePayload);
      }
      return adminApi.createBranch(payload);
    },
    onSuccess: () => {
      toast.success(t('actionSuccess'));
      void queryClient.invalidateQueries({ queryKey: ['admin', 'stores', 'branches'] });
      setBranchModalOpen(false);
      setEditingBranch(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: (b: StoreBranchDto) =>
      adminApi.updateBranch(b.id, { isActive: !b.isActive }),
    onSuccess: () => {
      toast.success(t('actionSuccess'));
      void queryClient.invalidateQueries({ queryKey: ['admin', 'stores', 'branches'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  function openCreateBranchModal() {
    setEditingBranch(null);
    setBranchChainId(
      chainFilter !== 'ALL' ? chainFilter : chains[0]?.id ?? '',
    );
    setBranchName('');
    setBranchAddress('');
    setBranchLat('41.311081');
    setBranchLng('69.240562');
    setBranchHours('08:00 - 23:00');
    setBranchActive(true);
    setBranchModalOpen(true);
  }

  function openEditBranchModal(branch: StoreBranchDto) {
    setEditingBranch(branch);
    setBranchChainId(branch.chainId);
    setBranchName(branch.name);
    setBranchAddress(branch.addressText);
    setBranchLat(String(branch.lat));
    setBranchLng(String(branch.lng));
    setBranchHours(branch.workingHours);
    setBranchActive(branch.isActive);
    setBranchModalOpen(true);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            {t('storesTitle')}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
            {t('storesSubtitle')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setChainModalOpen(true)}
            leftIcon={<Plus className="h-3.5 w-3.5" />}
          >
            {t('newChainBtn').replace(/^\+\s*/, '')}
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={openCreateBranchModal}
            disabled={chains.length === 0}
            leftIcon={<Plus className="h-3.5 w-3.5" />}
          >
            {t('newBranchBtn').replace(/^\+\s*/, '')}
          </Button>
        </div>
      </div>

      {/* Store Chains */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t('chainsSection')} ({chains.length})
          </h2>
          {chainFilter !== 'ALL' ? (
            <button
              type="button"
              onClick={() => setChainFilter('ALL')}
              className="text-xs font-bold text-brand-700 hover:underline cursor-pointer"
            >
              {t('allChains')}
            </button>
          ) : null}
        </div>

        {chainsQuery.isLoading ? (
          <div className="py-6 text-xs text-slate-400">{t('loading')}</div>
        ) : chains.length === 0 ? (
          <EmptyState
            icon={<Store className="h-5 w-5" />}
            title={t('noData')}
            action={
              <Button
                type="button"
                variant="primary"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => setChainModalOpen(true)}
              >
                {t('newChainBtn').replace(/^\+\s*/, '')}
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {chains.map((chain: StoreChainDto) => {
              const selected = chainFilter === chain.id;
              const count = branchCountByChain.get(chain.id) ?? 0;
              return (
                <button
                  key={chain.id}
                  type="button"
                  onClick={() =>
                    setChainFilter((prev) => (prev === chain.id ? 'ALL' : chain.id))
                  }
                  className={cn(
                    'flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-all cursor-pointer',
                    selected
                      ? 'border-brand-600 bg-brand-50/70 shadow-card ring-2 ring-brand-600/20'
                      : 'border-surface-border bg-white shadow-card hover:border-brand-200',
                  )}
                >
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-surface-border text-sm font-bold text-white"
                    style={{ backgroundColor: chain.accentColor || '#0F5132' }}
                  >
                    {chain.logoUrl ? (
                      <ProtectedImage
                        src={chain.logoUrl}
                        alt={chain.name}
                        resolveUrl={resolveAssetUrl}
                        getAccessToken={getStoredAccessToken}
                        enableLightbox={false}
                        className="h-full w-full rounded-none border-0 bg-transparent"
                        fallback={<span>{chain.name.slice(0, 2).toUpperCase()}</span>}
                      />
                    ) : (
                      chain.name.slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-slate-900">
                      {chain.name}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 truncate font-mono text-[11px] text-slate-500">
                      <span className="truncate">{chain.slug}</span>
                      <span>·</span>
                      <Badge variant="neutral">{count}</Badge>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Store Branches Table */}
      <Card className="overflow-hidden">
        <CardHeader className="py-3.5">
          <CardTitle className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Store className="h-4 w-4 text-brand-700" />
            <span>
              {t('branchesSection')} ({filteredBranches.length})
            </span>
          </CardTitle>
        </CardHeader>

        {branchesQuery.isLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-brand-700" />
            <span>{t('loading')}</span>
          </div>
        ) : branchesQuery.isError ? (
          <div className="bg-rose-50 p-4 text-xs text-rose-700">
            {getErrorMessage(branchesQuery.error, t('errorLoad'))}
          </div>
        ) : filteredBranches.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Store className="h-5 w-5" />}
              title={t('noData')}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-surface-border bg-surface-canvas text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">{t('branchName')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('branchChain')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('branchAddress')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('branchHours')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('statusCol')}</th>
                  <th className="px-4 py-2.5 text-right font-semibold" />
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {filteredBranches.map((branch) => (
                  <tr
                    key={branch.id}
                    className="transition-colors hover:bg-surface-canvas/70"
                  >
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{branch.name}</div>
                      {branch.productCount !== undefined ? (
                        <div className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                          {branch.productCount} SKU
                        </div>
                      ) : null}
                    </td>
                    <td className="px-3 py-3">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-surface-border bg-surface-canvas px-2.5 py-0.5 font-semibold text-slate-800">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{
                            backgroundColor: branch.chain?.accentColor || '#0F5132',
                          }}
                        />
                        {branch.chain?.name || '—'}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex max-w-xs items-start gap-1 text-slate-700">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-700" />
                        <span>{branch.addressText}</span>
                      </div>
                      <div className="mt-0.5 pl-4 font-mono text-[11px] text-slate-400">
                        {branch.lat.toFixed(5)}, {branch.lng.toFixed(5)}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        {branch.workingHours}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <button
                        type="button"
                        disabled={toggleActiveMutation.isPending}
                        onClick={() => toggleActiveMutation.mutate(branch)}
                        className="cursor-pointer"
                      >
                        <Badge
                          variant={branch.isActive ? 'success' : 'neutral'}
                          dot
                          className="transition-opacity hover:opacity-80"
                        >
                          {branch.isActive ? t('active') : t('inactive')}
                        </Badge>
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        leftIcon={<Edit3 className="h-3 w-3" />}
                        onClick={() => openEditBranchModal(branch)}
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

      {/* Create StoreChain Modal */}
      <Modal
        open={chainModalOpen}
        onClose={() => setChainModalOpen(false)}
        title={t('createChainTitle')}
        maxWidth="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setChainModalOpen(false)}
            >
              {t('cancel')}
            </Button>
            <Button
              type="submit"
              form="create-chain-form"
              variant="primary"
              size="sm"
              loading={createChainMutation.isPending}
            >
              {t('create')}
            </Button>
          </div>
        }
      >
        <form
          id="create-chain-form"
          onSubmit={(e) => {
            e.preventDefault();
            createChainMutation.mutate({
              name: chainName.trim(),
              slug: chainSlug.trim() || slugify(chainName),
              accentColor: chainColor || null,
              logoUrl: chainLogoUrl.trim() || null,
            });
          }}
          className="space-y-4"
        >
          <Input
            label={t('chainName')}
            type="text"
            required
            value={chainName}
            onChange={(e) => {
              const val = e.target.value;
              setChainName(val);
              if (!chainSlugTouched) setChainSlug(slugify(val));
            }}
            placeholder="Korzinka"
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              label={t('chainSlug')}
              type="text"
              required
              value={chainSlug}
              onChange={(e) => {
                setChainSlugTouched(true);
                setChainSlug(e.target.value);
              }}
              placeholder="korzinka"
              className="font-mono"
            />

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {t('chainColor')}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={chainColor}
                  onChange={(e) => setChainColor(e.target.value)}
                  className="h-10 w-11 shrink-0 cursor-pointer rounded-xl border border-surface-border bg-white p-1"
                />
                <Input
                  type="text"
                  value={chainColor}
                  onChange={(e) => setChainColor(e.target.value)}
                  className="font-mono"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              {t('chainLogoUrl')}
            </label>
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <Input
                  type="text"
                  value={chainLogoUrl}
                  onChange={(e) => setChainLogoUrl(e.target.value)}
                  placeholder="/uploads/..."
                />
              </div>
              <label className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-surface-border bg-surface-canvas px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-surface-muted">
                {uploadLogoMutation.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) uploadLogoMutation.mutate(file);
                  }}
                />
              </label>
            </div>
          </div>
        </form>
      </Modal>

      {/* Create / Edit StoreBranch Modal */}
      <Modal
        open={branchModalOpen}
        onClose={() => setBranchModalOpen(false)}
        title={editingBranch ? t('editBranchTitle') : t('createBranchTitle')}
        maxWidth="lg"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setBranchModalOpen(false)}
            >
              {t('cancel')}
            </Button>
            <Button
              type="submit"
              form="save-branch-form"
              variant="primary"
              size="sm"
              loading={saveBranchMutation.isPending}
            >
              {t('save')}
            </Button>
          </div>
        }
      >
        <form
          id="save-branch-form"
          onSubmit={(e) => {
            e.preventDefault();
            saveBranchMutation.mutate({
              chainId: branchChainId,
              name: branchName.trim(),
              addressText: branchAddress.trim(),
              lat: Number(branchLat),
              lng: Number(branchLng),
              workingHours: branchHours.trim(),
              isActive: branchActive,
            });
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label={t('branchChain')}
              required
              disabled={Boolean(editingBranch)}
              value={branchChainId}
              onChange={(e) => setBranchChainId(e.target.value)}
            >
              {chains.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>

            <Input
              label={t('branchName')}
              type="text"
              required
              value={branchName}
              onChange={(e) => setBranchName(e.target.value)}
              placeholder="Korzinka Chilonzor"
            />
          </div>

          <Input
            label={t('branchAddress')}
            type="text"
            required
            value={branchAddress}
            onChange={(e) => setBranchAddress(e.target.value)}
            placeholder="Toshkent sh., Bunyodkor ko‘chasi 52"
          />

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Input
              label={t('branchLat')}
              type="number"
              step="any"
              required
              value={branchLat}
              onChange={(e) => setBranchLat(e.target.value)}
              className="font-mono"
            />
            <Input
              label={t('branchLng')}
              type="number"
              step="any"
              required
              value={branchLng}
              onChange={(e) => setBranchLng(e.target.value)}
              className="font-mono"
            />
            <div className="col-span-2 sm:col-span-1">
              <Input
                label={t('branchHours')}
                type="text"
                required
                value={branchHours}
                onChange={(e) => setBranchHours(e.target.value)}
                placeholder="08:00 - 23:00"
              />
            </div>
          </div>

          <label className="flex cursor-pointer select-none items-center gap-2.5 pt-1 text-xs">
            <input
              type="checkbox"
              checked={branchActive}
              onChange={(e) => setBranchActive(e.target.checked)}
              className="h-4 w-4 rounded border-surface-border text-brand-700 focus:ring-brand-500"
            />
            <span className="font-semibold text-slate-800">{t('branchActive')}</span>
          </label>
        </form>
      </Modal>
    </div>
  );
}
