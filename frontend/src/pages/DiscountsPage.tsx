import { FormEvent, useCallback, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Plus,
  Power,
  Search,
} from 'lucide-react';
import { Modal } from '../components/common/Modal';
import { useOptionalRestaurant } from '../context/RestaurantContext';
import { useAsyncData } from '../hooks/useAsyncData';
import { discountService } from '../services';
import type { CreateDiscountRequest } from '../services/discountService';
import {
  DiscountCode,
  DiscountStatus,
  DiscountType,
  UserRole,
} from '../types';
import {
  DISCOUNT_STATUS_LABELS,
  formatFullDateVi,
  formatVnd,
} from '../utils';

type StatusFilter = 'ALL' | DiscountStatus;

const STATUS_FILTER_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: DiscountStatus.ACTIVE, label: DISCOUNT_STATUS_LABELS[DiscountStatus.ACTIVE] },
  { value: DiscountStatus.DISABLED, label: DISCOUNT_STATUS_LABELS[DiscountStatus.DISABLED] },
  { value: DiscountStatus.EXPIRED, label: DISCOUNT_STATUS_LABELS[DiscountStatus.EXPIRED] },
];

const STATUS_COLOR: Record<DiscountStatus, string> = {
  [DiscountStatus.ACTIVE]: 'text-[#15803D]',
  [DiscountStatus.EXPIRED]: 'text-[#B91C1C]',
  [DiscountStatus.DISABLED]: 'text-[#6E675E]',
};

function createEmptyForm(): CreateDiscountRequest {
  return {
    code: '',
    title: '',
    description: '',
    type: DiscountType.FIXED_AMOUNT,
    value: 50_000,
    minOrderVnd: 200_000,
    maxDiscountVnd: 200_000,
    usageLimit: 100,
    validFrom: '2026-11-01',
    validTo: '2026-12-31',
  };
}

export function DiscountsPage() {
  const restaurant = useOptionalRestaurant();
  const isManager = restaurant?.currentUser.role === UserRole.MANAGER;

  const fetchDiscounts = useCallback(async () => {
    const res = await discountService.getDiscountCodes();
    return res.data;
  }, []);

  const {
    data: discounts,
    loading,
    error,
    reload,
  } = useAsyncData<DiscountCode[]>(fetchDiscounts, []);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<CreateDiscountRequest>(() => createEmptyForm());
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const filteredDiscounts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return discounts.filter((d) => {
      if (statusFilter !== 'ALL' && d.status !== statusFilter) {
        return false;
      }
      if (!query) return true;
      return (
        d.code.toLowerCase().includes(query) ||
        d.title.toLowerCase().includes(query) ||
        d.description.toLowerCase().includes(query)
      );
    });
  }, [discounts, statusFilter, searchQuery]);

  const activeCount = discounts.filter(
    (d) => d.status === DiscountStatus.ACTIVE
  ).length;
  const expiredCount = discounts.filter(
    (d) => d.status === DiscountStatus.EXPIRED
  ).length;
  const totalUses = discounts.reduce((sum, d) => sum + d.usedCount, 0);

  async function handleCreateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    if (!form.code.trim() || !form.title.trim()) {
      setFormError('Vui lòng nhập đầy đủ mã ưu đãi và tên chương trình.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await discountService.createDiscountCode(form);
      setCreateOpen(false);
      setForm(createEmptyForm());
      setFeedback({ type: 'success', message: res.message });
      reload();
      void restaurant?.refreshAll();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Không thể tạo mã giảm giá.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleStatus(discount: DiscountCode) {
    if (discount.status === DiscountStatus.EXPIRED) return;
    const nextStatus =
      discount.status === DiscountStatus.ACTIVE
        ? DiscountStatus.DISABLED
        : DiscountStatus.ACTIVE;

    setTogglingId(discount.id);
    setFeedback(null);
    try {
      const res = await discountService.updateDiscountStatus(
        discount.id,
        nextStatus
      );
      setFeedback({
        type: 'success',
        message: `${discount.code}: ${DISCOUNT_STATUS_LABELS[res.data.status]}`,
      });
      reload();
      void restaurant?.refreshAll();
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Không thể cập nhật trạng thái mã giảm giá.',
      });
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-[#1F1D1A]">
            Quản lý mã giảm giá
          </h1>
          <p className="text-sm text-[#5E5850]">
            Thiết lập chương trình khuyến mãi, điều kiện đơn tối thiểu và kiểm
            soát hiệu lực áp dụng tại màn hình thu ngân.
          </p>
        </div>

        {isManager && (
          <button
            type="button"
            onClick={() => {
              setForm(createEmptyForm());
              setFormError(null);
              setCreateOpen(true);
            }}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#C2572B] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#A5451E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C2572B] cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Tạo mã giảm giá</span>
          </button>
        )}
      </div>

      {/* Dải KPI tổng quan */}
      <section
        aria-label="Tổng quan khuyến mãi"
        className="grid grid-cols-2 lg:grid-cols-4 rounded-xl border border-[#E6E2DC] bg-white divide-y lg:divide-y-0 divide-x divide-[#E6E2DC]"
      >
        <div className="px-5 py-4 space-y-1">
          <p className="text-xs font-medium text-[#6E675E]">Tổng mã khuyến mãi</p>
          <p className="font-display text-xl font-bold text-[#1F1D1A] tabular-nums">
            {loading ? '—' : discounts.length}
          </p>
          <p className="text-xs text-[#7A7268]">Toàn hệ thống</p>
        </div>
        <div className="px-5 py-4 space-y-1">
          <p className="text-xs font-medium text-[#6E675E]">Đang áp dụng</p>
          <p className="font-display text-xl font-bold text-[#15803D] tabular-nums">
            {loading ? '—' : activeCount}
          </p>
          <p className="text-xs text-[#7A7268]">Trạng thái ACTIVE</p>
        </div>
        <div className="px-5 py-4 space-y-1">
          <p className="text-xs font-medium text-[#6E675E]">Đã hết hạn</p>
          <p className="font-display text-xl font-bold text-[#B91C1C] tabular-nums">
            {loading ? '—' : expiredCount}
          </p>
          <p className="text-xs text-[#7A7268]">Trạng thái EXPIRED</p>
        </div>
        <div className="px-5 py-4 space-y-1">
          <p className="text-xs font-medium text-[#6E675E]">Tổng lượt đã dùng</p>
          <p className="font-display text-xl font-bold text-[#1F1D1A] tabular-nums">
            {loading ? '—' : totalUses}
          </p>
          <p className="text-xs text-[#7A7268]">Cộng dồn hóa đơn</p>
        </div>
      </section>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
              : 'border-[#F3C5C0] bg-[#FEF3F2] text-[#B42318]'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold underline underline-offset-2 cursor-pointer whitespace-nowrap"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Bảng danh sách mã giảm giá */}
      <section className="rounded-xl border border-[#E6E2DC] bg-white overflow-hidden">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between px-5 py-4 border-b border-[#E6E2DC]">
          <div className="relative w-full lg:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8A8378]"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Tìm mã giảm giá"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo mã hoặc tên chương trình..."
              className="h-10 w-full rounded-lg border border-[#DCD7CE] bg-[#FAF9F7] pl-9 pr-3 text-sm text-[#1F1D1A] placeholder:text-[#8A8378] focus:border-[#C2572B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C2572B]/20"
            />
          </div>

          <div
            role="group"
            aria-label="Lọc trạng thái mã giảm giá"
            className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F2EFEA] p-1"
          >
            {STATUS_FILTER_OPTIONS.map((option) => {
              const active = statusFilter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setStatusFilter(option.value)}
                  className={`h-8 rounded-md px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-white text-[#1F1D1A] shadow-xs font-semibold'
                      : 'text-[#5E5850] hover:text-[#1F1D1A]'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="m-5 flex items-center justify-between gap-3 rounded-lg border border-[#F3C5C0] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={reload}
              className="text-xs font-semibold underline cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        )}

        {!error && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E6E2DC] bg-[#FAF9F7] text-xs font-semibold text-[#5E5850]">
                  <th scope="col" className="px-3.5 py-3 whitespace-nowrap">
                    Mã ưu đãi
                  </th>
                  <th scope="col" className="px-3.5 py-3 whitespace-nowrap">
                    Chương trình
                  </th>
                  <th scope="col" className="px-3.5 py-3 text-right whitespace-nowrap">
                    Mức giảm
                  </th>
                  <th scope="col" className="px-3.5 py-3 text-right whitespace-nowrap">
                    Đơn tối thiểu
                  </th>
                  <th scope="col" className="px-3.5 py-3 text-right whitespace-nowrap">
                    Lượt dùng
                  </th>
                  <th scope="col" className="px-3.5 py-3 whitespace-nowrap">
                    Hiệu lực
                  </th>
                  <th scope="col" className="px-3.5 py-3 whitespace-nowrap">
                    Trạng thái
                  </th>
                  {isManager && (
                    <th scope="col" className="px-3.5 py-3 text-right whitespace-nowrap">
                      Thao tác
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6] text-sm">
                {loading ? (
                  Array.from({ length: 4 }).map((_, idx) => (
                    <tr key={idx} className="h-14">
                      {Array.from({ length: isManager ? 8 : 7 }).map((__, cIdx) => (
                        <td key={cIdx} className="px-3.5 py-3">
                          <div className="h-4 w-20 rounded bg-[#EFECE6] animate-pulse" />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : filteredDiscounts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={isManager ? 8 : 7}
                      className="px-3.5 py-12 text-center text-sm text-[#6E675E]"
                    >
                      Không có mã giảm giá nào phù hợp với bộ lọc hiện tại.
                    </td>
                  </tr>
                ) : (
                  filteredDiscounts.map((row) => (
                    <tr key={row.id} className="hover:bg-[#FAF9F7] transition-colors">
                      <td className="px-3.5 py-3 font-mono text-xs font-bold text-[#9A3D18] whitespace-nowrap">
                        {row.code}
                      </td>
                      <td className="px-3.5 py-3">
                        <p className="font-medium text-[#1F1D1A]">{row.title}</p>
                        <p className="text-xs text-[#6E675E] line-clamp-1 max-w-[230px]">
                          {row.description}
                        </p>
                      </td>
                      <td className="px-3.5 py-3 text-right font-semibold tabular-nums text-[#1F1D1A] whitespace-nowrap">
                        {row.type === DiscountType.PERCENTAGE
                          ? `${row.value}%`
                          : formatVnd(row.value)}
                      </td>
                      <td className="px-3.5 py-3 text-right tabular-nums text-[#4A453E] whitespace-nowrap">
                        {formatVnd(row.minOrderVnd)}
                      </td>
                      <td className="px-3.5 py-3 text-right tabular-nums text-[#4A453E] whitespace-nowrap">
                        {row.usedCount} / {row.usageLimit}
                      </td>
                      <td className="px-3.5 py-3 text-xs tabular-nums text-[#5E5850] whitespace-nowrap">
                        {formatFullDateVi(row.validFrom)} – {formatFullDateVi(row.validTo)}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        <span className={`font-medium ${STATUS_COLOR[row.status]}`}>
                          {DISCOUNT_STATUS_LABELS[row.status]}
                        </span>
                      </td>
                      {isManager && (
                        <td className="px-3.5 py-3 text-right whitespace-nowrap">
                          {row.status === DiscountStatus.EXPIRED ? (
                            <span className="text-xs text-[#8A8378]">Hết hạn</span>
                          ) : (
                            <button
                              type="button"
                              disabled={togglingId === row.id}
                              onClick={() => void handleToggleStatus(row)}
                              className={`inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                                row.status === DiscountStatus.ACTIVE
                                  ? 'border-[#DCD7CE] bg-white text-[#5E5850] hover:border-[#F3C5C0] hover:bg-[#FEF3F2] hover:text-[#B91C1C]'
                                  : 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D] hover:bg-[#DCFCE7]'
                              }`}
                            >
                              <Power className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>
                                {row.status === DiscountStatus.ACTIVE
                                  ? 'Tạm ngưng'
                                  : 'Kích hoạt'}
                              </span>
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal tạo mã giảm giá mới */}
      <Modal
        open={createOpen}
        title="Tạo mã giảm giá mới"
        subtitle="Thiết lập ưu đãi mới áp dụng tại màn hình thanh toán (POST /api/v1/billing/discounts)"
        onClose={submitting ? () => undefined : () => setCreateOpen(false)}
        maxWidthClass="max-w-xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              disabled={submitting}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-[#DCD7CE] bg-white px-4 text-sm font-medium text-[#1F1D1A] hover:bg-[#F2EFEA] disabled:opacity-60 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="discount-create-form"
              disabled={submitting}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#C2572B] px-5 text-sm font-semibold text-white hover:bg-[#A5451E] disabled:opacity-60 cursor-pointer"
            >
              {submitting && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              <span>Lưu mã giảm giá</span>
            </button>
          </>
        }
      >
        <form
          id="discount-create-form"
          onSubmit={(e) => void handleCreateSubmit(e)}
          className="space-y-4"
        >
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-[#F3C5C0] bg-[#FEF3F2] px-3.5 py-2.5 text-sm text-[#B42318]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label htmlFor="dc-code" className="block text-sm font-medium text-[#1F1D1A]">
                Mã ưu đãi <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="dc-code"
                type="text"
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="VD: CUOITUAN20"
                className="h-10 w-full rounded-lg border border-[#DCD7CE] bg-[#FAF9F7] px-3 font-mono text-sm uppercase focus:border-[#C2572B] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="dc-type" className="block text-sm font-medium text-[#1F1D1A]">
                Loại giảm giá
              </label>
              <select
                id="dc-type"
                value={form.type}
                onChange={(e) =>
                  setForm({
                    ...form,
                    type: e.target.value as DiscountType,
                    value: e.target.value === DiscountType.PERCENTAGE ? 15 : 50_000,
                  })
                }
                className="h-10 w-full rounded-lg border border-[#DCD7CE] bg-[#FAF9F7] px-3 text-sm focus:border-[#C2572B] focus:bg-white focus:outline-none"
              >
                <option value={DiscountType.FIXED_AMOUNT}>Số tiền cố định (VNĐ)</option>
                <option value={DiscountType.PERCENTAGE}>Theo phần trăm (%)</option>
              </select>
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="dc-title" className="block text-sm font-medium text-[#1F1D1A]">
                Tên chương trình <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="dc-title"
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Ví dụ: Ưu đãi cuối tuần giảm 50.000đ"
                className="h-10 w-full rounded-lg border border-[#DCD7CE] bg-[#FAF9F7] px-3 text-sm focus:border-[#C2572B] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="dc-value" className="block text-sm font-medium text-[#1F1D1A]">
                {form.type === DiscountType.PERCENTAGE ? 'Mức giảm (%)' : 'Mức giảm (VNĐ)'}
              </label>
              <input
                id="dc-value"
                type="number"
                min={1}
                value={form.value}
                onChange={(e) => setForm({ ...form, value: Number(e.target.value) })}
                className="h-10 w-full rounded-lg border border-[#DCD7CE] bg-[#FAF9F7] px-3 text-sm tabular-nums focus:border-[#C2572B] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="dc-min" className="block text-sm font-medium text-[#1F1D1A]">
                Đơn tối thiểu (VNĐ)
              </label>
              <input
                id="dc-min"
                type="number"
                min={0}
                step={10000}
                value={form.minOrderVnd}
                onChange={(e) => setForm({ ...form, minOrderVnd: Number(e.target.value) })}
                className="h-10 w-full rounded-lg border border-[#DCD7CE] bg-[#FAF9F7] px-3 text-sm tabular-nums focus:border-[#C2572B] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="dc-from" className="block text-sm font-medium text-[#1F1D1A]">
                Hiệu lực từ
              </label>
              <input
                id="dc-from"
                type="date"
                value={form.validFrom}
                onChange={(e) => setForm({ ...form, validFrom: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#DCD7CE] bg-[#FAF9F7] px-3 text-sm tabular-nums focus:border-[#C2572B] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="dc-to" className="block text-sm font-medium text-[#1F1D1A]">
                Đến ngày
              </label>
              <input
                id="dc-to"
                type="date"
                value={form.validTo}
                onChange={(e) => setForm({ ...form, validTo: e.target.value })}
                className="h-10 w-full rounded-lg border border-[#DCD7CE] bg-[#FAF9F7] px-3 text-sm tabular-nums focus:border-[#C2572B] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="dc-desc" className="block text-sm font-medium text-[#1F1D1A]">
              Mô tả chi tiết
            </label>
            <input
              id="dc-desc"
              type="text"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Điều kiện và ghi chú áp dụng..."
              className="h-10 w-full rounded-lg border border-[#DCD7CE] bg-[#FAF9F7] px-3 text-sm focus:border-[#C2572B] focus:bg-white focus:outline-none"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
