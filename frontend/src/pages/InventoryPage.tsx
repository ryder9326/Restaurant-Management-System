import { FormEvent, useCallback, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Package,
  PackagePlus,
  Pencil,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import { Modal } from '../components/common/Modal';
import { useAsyncData } from '../hooks/useAsyncData';
import { inventoryService } from '../services';
import { Ingredient, UpsertIngredientRequest } from '../types';
import { formatFullDateVi } from '../utils';

type InventoryFilter = 'ALL' | 'LOW_STOCK' | 'EXPIRING';

const LOW_STOCK_THRESHOLD = 10;

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDaysUntil(isoDate: string | null): number | null {
  if (!isoDate) return null;
  const target = new Date(`${isoDate}T00:00:00`);
  const today = new Date(`${getTodayIso()}T00:00:00`);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

function suggestNextIngredientCode(items: Ingredient[]): string {
  const maxNum = items.reduce((max, item) => {
    const match = item.code.match(/(\d+)$/);
    return Math.max(max, match ? Number(match[1]) : 0);
  }, 0);
  return `NL${String(maxNum + 1).padStart(2, '0')}`;
}

const inputClass =
  'h-10 w-full rounded-lg border border-[#DCD7CE] bg-white px-3 text-sm text-[#1F1D1A] placeholder:text-[#8A8378] transition-colors focus:border-[#C2572B] focus:outline-none focus:ring-2 focus:ring-[#C2572B]/20';

export function InventoryPage() {
  const fetchIngredients = useCallback(async () => {
    const res = await inventoryService.getIngredients();
    return res.data;
  }, []);

  const {
    data: ingredients,
    loading,
    error,
    reload,
  } = useAsyncData<Ingredient[]>(fetchIngredients, [], 5000);

  const [filter, setFilter] = useState<InventoryFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Modal Thêm / Sửa nguyên liệu
  const [upsertOpen, setUpsertOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Ingredient | null>(null);
  const [formState, setFormState] = useState<UpsertIngredientRequest>({
    code: '',
    name: '',
    unit: 'Kg',
    stockQuantity: 10,
    expiryDate: '2027-12-31',
    suppliers: [],
  });
  const [supplierInput, setSupplierInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Modal Nhập thêm kho
  const [importTarget, setImportTarget] = useState<Ingredient | null>(null);
  const [importQty, setImportQty] = useState('5');
  const [importError, setImportError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const lowStockCount = useMemo(
    () =>
      ingredients.filter((item) => item.stockQuantity <= LOW_STOCK_THRESHOLD)
        .length,
    [ingredients]
  );

  const expiringCount = useMemo(
    () =>
      ingredients.filter((item) => {
        const days = getDaysUntil(item.expiryDate);
        return days !== null && days <= 7;
      }).length,
    [ingredients]
  );

  const totalSuppliers = useMemo(() => {
    const set = new Set<string>();
    for (const item of ingredients) {
      for (const s of item.suppliers) set.add(s);
    }
    return set.size;
  }, [ingredients]);

  const filteredIngredients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ingredients.filter((item) => {
      if (filter === 'LOW_STOCK' && item.stockQuantity > LOW_STOCK_THRESHOLD) {
        return false;
      }
      if (filter === 'EXPIRING') {
        const days = getDaysUntil(item.expiryDate);
        if (days === null || days > 7) return false;
      }
      if (!q) return true;
      return (
        item.code.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.suppliers.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [filter, ingredients, searchQuery]);

  function openCreateModal() {
    setEditingItem(null);
    setFormError(null);
    setFormState({
      code: suggestNextIngredientCode(ingredients),
      name: '',
      unit: 'Kg',
      stockQuantity: 10,
      expiryDate: '2027-12-31',
      suppliers: [],
    });
    setSupplierInput('');
    setUpsertOpen(true);
  }

  function openEditModal(item: Ingredient) {
    setEditingItem(item);
    setFormError(null);
    setFormState({
      code: item.code,
      name: item.name,
      unit: item.unit,
      stockQuantity: item.stockQuantity,
      expiryDate: item.expiryDate ?? '2027-12-31',
      suppliers: item.suppliers,
    });
    setSupplierInput(item.suppliers.join(', '));
    setUpsertOpen(true);
  }

  async function handleSubmitUpsert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (!formState.code.trim() || !formState.name.trim() || !formState.unit.trim()) {
      setFormError('Vui lòng nhập đầy đủ mã, tên nguyên liệu và đơn vị tính.');
      return;
    }
    if (!Number.isFinite(formState.stockQuantity) || formState.stockQuantity < 0) {
      setFormError('Số lượng tồn phải lớn hơn hoặc bằng 0.');
      return;
    }
    if (!formState.expiryDate) {
      setFormError('Vui lòng chọn hạn sử dụng cho nguyên liệu.');
      return;
    }

    const suppliers = supplierInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setSubmitting(true);
    try {
      if (editingItem) {
        const res = await inventoryService.updateIngredient(editingItem.code, {
          ...formState,
          suppliers,
        });
        setFeedback({
          type: 'success',
          message: `Đã cập nhật nguyên liệu "${res.data.name}" (${res.data.code}).`,
        });
      } else {
        const res = await inventoryService.createIngredient({
          ...formState,
          suppliers,
        });
        setFeedback({
          type: 'success',
          message: `Đã thêm nguyên liệu mới "${res.data.name}" (${res.data.code}) vào kho.`,
        });
      }
      setUpsertOpen(false);
      reload();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Không thể lưu nguyên liệu.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!importTarget) return;
    setImportError(null);

    const qty = Number(importQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      setImportError('Số lượng nhập thêm phải lớn hơn 0.');
      return;
    }

    setImporting(true);
    try {
      const res = await inventoryService.importIngredientStock(
        importTarget.code,
        qty
      );
      setFeedback({
        type: 'success',
        message: `Đã nhập thêm ${qty} ${res.data.unit} "${res.data.name}" (tồn mới: ${res.data.stockQuantity} ${res.data.unit}).`,
      });
      setImportTarget(null);
      reload();
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Không thể nhập kho nguyên liệu.'
      );
    } finally {
      setImporting(false);
    }
  }

  const tabs: { value: InventoryFilter; label: string }[] = [
    { value: 'ALL', label: 'Tất cả' },
    { value: 'LOW_STOCK', label: `Sắp hết (≤ ${LOW_STOCK_THRESHOLD})` },
    { value: 'EXPIRING', label: 'Quá hạn / Sắp hết hạn' },
  ];

  return (
    <div className="space-y-6">
      {/* Tiêu đề & hành động */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5 min-w-0">
          <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-[#1F1D1A]">
            Kho nguyên liệu
          </h1>
          <p className="text-sm text-[#5E5850] max-w-2xl leading-relaxed">
            Kiểm soát tồn kho, hạn sử dụng, nhập hàng và liên kết nguyên liệu
            với thực đơn để tự động trừ kho khi phục vụ gọi món.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={reload}
            disabled={loading}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#DCD7CE] bg-white px-4 text-sm font-medium text-[#1F1D1A] transition-colors hover:border-[#C2572B]/50 hover:bg-[#FDF5F1] hover:text-[#9A3D18] disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? 'animate-spin text-[#C2572B]' : 'text-[#6E675E]'}`}
              aria-hidden="true"
            />
            <span>Tải lại</span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#C2572B] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#A5451E] cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Thêm nguyên liệu</span>
          </button>
        </div>
      </div>

      {/* Chỉ số tổng quan */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 rounded-xl border border-[#E6E2DC] bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#E6E2DC]">
        <div className="px-5 py-4 space-y-1">
          <p className="text-xs font-medium text-[#6E675E]">Tổng nguyên liệu</p>
          <p className="text-2xl font-bold text-[#1F1D1A] tabular-nums">
            {loading ? '—' : ingredients.length}
          </p>
          <p className="text-xs text-[#7A7268]">Đang theo dõi trong kho</p>
        </div>
        <div className="px-5 py-4 space-y-1">
          <p className="text-xs font-medium text-[#6E675E]">Sắp hết tồn</p>
          <p className="text-2xl font-bold text-[#B45309] tabular-nums">
            {loading ? '—' : lowStockCount}
          </p>
          <p className="text-xs text-[#7A7268]">Mức tồn ≤ {LOW_STOCK_THRESHOLD}</p>
        </div>
        <div className="px-5 py-4 space-y-1">
          <p className="text-xs font-medium text-[#6E675E]">
            Quá hạn / Sắp hết hạn
          </p>
          <p className="text-2xl font-bold text-[#B91C1C] tabular-nums">
            {loading ? '—' : expiringCount}
          </p>
          <p className="text-xs text-[#7A7268]">Trong vòng 7 ngày tới</p>
        </div>
        <div className="px-5 py-4 space-y-1">
          <p className="text-xs font-medium text-[#6E675E]">Nhà cung cấp</p>
          <p className="text-2xl font-bold text-[#15803D] tabular-nums">
            {loading ? '—' : totalSuppliers}
          </p>
          <p className="text-xs text-[#7A7268]">Đơn vị cung ứng liên kết</p>
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
              : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-medium underline cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Bộ lọc & tìm kiếm */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {tabs.map((tab) => {
            const active = filter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setFilter(tab.value)}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1F1D1A] text-white'
                    : 'bg-white text-[#5E5850] border border-[#E6E2DC] hover:bg-[#F7F6F4] hover:text-[#1F1D1A]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8378]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm mã, tên nguyên liệu, NCC..."
            className="h-10 w-full rounded-lg border border-[#DCD7CE] bg-white pl-9 pr-3 text-sm text-[#1F1D1A] placeholder:text-[#9A9186] focus:border-[#C2572B] focus:outline-none focus:ring-2 focus:ring-[#C2572B]/20"
          />
        </div>
      </div>

      {/* Bảng danh sách nguyên liệu */}
      <section className="overflow-hidden rounded-xl border border-[#E6E2DC] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E6E2DC] bg-[#FAF9F7] text-xs font-semibold uppercase tracking-wide text-[#6E675E]">
                <th className="px-5 py-3.5">Mã</th>
                <th className="px-5 py-3.5">Tên nguyên liệu</th>
                <th className="px-5 py-3.5 text-right">Tồn kho</th>
                <th className="px-5 py-3.5">Hạn sử dụng</th>
                <th className="px-5 py-3.5">Nhà cung cấp</th>
                <th className="px-5 py-3.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE7]">
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-sm text-[#6E675E]"
                  >
                    Đang tải danh sách nguyên liệu...
                  </td>
                </tr>
              ) : filteredIngredients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center gap-2 text-[#6E675E]">
                      <Package className="h-6 w-6 text-[#A39A8E]" aria-hidden="true" />
                      <p className="font-medium text-[#1F1D1A]">
                        Không có nguyên liệu phù hợp
                      </p>
                      <p className="text-xs">
                        Thử thay đổi bộ lọc hoặc bấm Thêm nguyên liệu mới.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredIngredients.map((item) => {
                  const days = getDaysUntil(item.expiryDate);
                  const isExpired = days !== null && days < 0;
                  const isExpiring = days !== null && days >= 0 && days <= 7;
                  const isLowStock = item.stockQuantity <= LOW_STOCK_THRESHOLD;

                  return (
                    <tr
                      key={item.code}
                      className="transition-colors hover:bg-[#FAF9F7]"
                    >
                      <td className="px-5 py-4 font-mono text-xs font-semibold text-[#9A3D18]">
                        {item.code}
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-medium text-[#1F1D1A]">{item.name}</p>
                        {item.managerName && (
                          <p className="mt-0.5 text-xs text-[#6E675E]">
                            Phụ trách: {item.managerName}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right tabular-nums">
                        <span
                          className={`font-semibold ${
                            isLowStock ? 'text-[#B45309]' : 'text-[#1F1D1A]'
                          }`}
                        >
                          {item.stockQuantity.toLocaleString('vi-VN')}
                        </span>{' '}
                        <span className="text-xs text-[#6E675E]">{item.unit}</span>
                      </td>
                      <td className="px-5 py-4 tabular-nums">
                        {item.expiryDate ? (
                          <div className="flex flex-col gap-0.5">
                            <span
                              className={`font-medium ${
                                isExpired
                                  ? 'text-[#B91C1C]'
                                  : isExpiring
                                    ? 'text-[#B45309]'
                                    : 'text-[#1F1D1A]'
                              }`}
                            >
                              {formatFullDateVi(item.expiryDate)}
                            </span>
                            {isExpired && (
                              <span className="text-[11px] font-medium text-[#B91C1C]">
                                Đã quá hạn — cần gia hạn/nhập lô mới
                              </span>
                            )}
                            {isExpiring && (
                              <span className="text-[11px] font-medium text-[#B45309]">
                                Còn {days} ngày
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-[#6E675E]">Không giới hạn</span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        {item.suppliers.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {item.suppliers.map((sup) => (
                              <span
                                key={sup}
                                className="inline-flex rounded-md border border-[#E6E2DC] bg-[#FAF9F7] px-2 py-0.5 text-xs text-[#4A453E]"
                              >
                                {sup}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-[#8A8378]">Chưa gắn NCC</span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setImportTarget(item);
                              setImportQty('5');
                              setImportError(null);
                            }}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DCD7CE] bg-white px-2.5 text-xs font-medium text-[#15803D] hover:bg-[#F0FDF4] cursor-pointer"
                          >
                            <PackagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Nhập kho</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DCD7CE] bg-white px-2.5 text-xs font-medium text-[#1F1D1A] hover:bg-[#F2EFEA] cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Sửa</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Thêm / Sửa nguyên liệu */}
      <Modal
        open={upsertOpen}
        title={editingItem ? 'Cập nhật nguyên liệu' : 'Thêm nguyên liệu mới'}
        subtitle={
          editingItem
            ? `Điều chỉnh thông tin, tồn kho hoặc gia hạn lô hàng ${editingItem.code}`
            : 'Khai báo nguyên liệu mới vào kho để gắn với món ăn trên thực đơn'
        }
        onClose={submitting ? () => undefined : () => setUpsertOpen(false)}
        maxWidthClass="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setUpsertOpen(false)}
              disabled={submitting}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-[#DCD7CE] bg-white px-4 text-sm font-medium text-[#1F1D1A] hover:bg-[#F2EFEA] cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="ingredient-upsert-form"
              disabled={submitting}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#C2572B] px-5 text-sm font-semibold text-white hover:bg-[#A5451E] disabled:opacity-60 cursor-pointer"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{editingItem ? 'Lưu thay đổi' : 'Thêm vào kho'}</span>
            </button>
          </>
        }
      >
        <form
          id="ingredient-upsert-form"
          onSubmit={handleSubmitUpsert}
          className="space-y-4"
        >
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-[#F3C5C0] bg-[#FEF3F2] px-3 py-2.5 text-sm text-[#B42318]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#1F1D1A]">
                Mã nguyên liệu *
              </label>
              <input
                type="text"
                value={formState.code}
                disabled={Boolean(editingItem)}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, code: e.target.value }))
                }
                placeholder="Ví dụ: NL11"
                className={`${inputClass} font-mono disabled:bg-[#EFECE6] disabled:text-[#6E675E]`}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#1F1D1A]">
                Đơn vị tính *
              </label>
              <input
                type="text"
                value={formState.unit}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, unit: e.target.value }))
                }
                placeholder="Kg, Con, Hộp, Chai..."
                className={inputClass}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-[#1F1D1A]">
              Tên nguyên liệu *
            </label>
            <input
              type="text"
              value={formState.name}
              onChange={(e) =>
                setFormState((p) => ({ ...p, name: e.target.value }))
              }
              placeholder="Ví dụ: Cá hồi Na Uy phi lê"
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#1F1D1A]">
                Số lượng tồn *
              </label>
              <input
                type="number"
                min={0}
                step="0.5"
                value={formState.stockQuantity}
                onChange={(e) =>
                  setFormState((p) => ({
                    ...p,
                    stockQuantity: Number(e.target.value),
                  }))
                }
                className={`${inputClass} tabular-nums`}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#1F1D1A]">
                Hạn sử dụng *
              </label>
              <input
                type="date"
                value={formState.expiryDate}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, expiryDate: e.target.value }))
                }
                className={inputClass}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-[#1F1D1A]">
              Nhà cung cấp (cách nhau bằng dấu phẩy)
            </label>
            <input
              type="text"
              value={supplierInput}
              onChange={(e) => setSupplierInput(e.target.value)}
              placeholder="Ví dụ: Hải Sản Biển Đông, Thực Phẩm Á Châu"
              className={inputClass}
            />
          </div>
        </form>
      </Modal>

      {/* Modal Nhập thêm tồn kho */}
      <Modal
        open={Boolean(importTarget)}
        title="Nhập thêm nguyên liệu vào kho"
        subtitle={
          importTarget
            ? `${importTarget.name} (${importTarget.code}) · Tồn hiện tại: ${importTarget.stockQuantity} ${importTarget.unit}`
            : ''
        }
        onClose={importing ? () => undefined : () => setImportTarget(null)}
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setImportTarget(null)}
              disabled={importing}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-[#DCD7CE] bg-white px-4 text-sm font-medium text-[#1F1D1A] hover:bg-[#F2EFEA] cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="ingredient-import-form"
              disabled={importing}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#15803D] px-5 text-sm font-semibold text-white hover:bg-[#166534] disabled:opacity-60 cursor-pointer"
            >
              {importing && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Xác nhận nhập kho</span>
            </button>
          </>
        }
      >
        <form
          id="ingredient-import-form"
          onSubmit={handleConfirmImport}
          className="space-y-4"
        >
          {importError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-[#F3C5C0] bg-[#FEF3F2] px-3 py-2.5 text-sm text-[#B42318]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{importError}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-[#1F1D1A]">
              Số lượng nhập thêm ({importTarget?.unit}) *
            </label>
            <input
              type="number"
              min="0.01"
              step="any"
              value={importQty}
              onChange={(e) => setImportQty(e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
