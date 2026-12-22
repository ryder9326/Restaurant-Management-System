import { FormEvent, useCallback, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Tag,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { Modal } from '../components/common/Modal';
import { useOptionalRestaurant } from '../context/RestaurantContext';
import { useAsyncData } from '../hooks/useAsyncData';
import { discountService } from '../services';
import {
  DiscountCode,
  DiscountStatus,
  DiscountType,
  UserRole,
} from '../types';
import { DISCOUNT_STATUS_LABELS, formatFullDateVi, formatVnd } from '../utils';

type StatusFilter = 'ALL' | DiscountStatus;

const STATUS_BADGE_STYLE: Record<DiscountStatus, string> = {
  [DiscountStatus.ACTIVE]: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
  [DiscountStatus.EXPIRED]: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
  [DiscountStatus.DISABLED]: 'bg-[#F5F3EF] text-[#6E675E] border-[#E6E2DC]',
};

const inputClass =
  'h-10 w-full rounded-lg border border-[#DCD7CE] bg-white px-3 text-sm text-[#1F1D1A] placeholder:text-[#8A8378] transition-colors focus:border-[#C2572B] focus:outline-none focus:ring-2 focus:ring-[#C2572B]/20';

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function DiscountsPage() {
  const restaurant = useOptionalRestaurant();
  const canManageDiscounts =
    !restaurant || restaurant.currentUser.role === UserRole.MANAGER;

  const fetchDiscounts = useCallback(async () => {
    const res = await discountService.getDiscountCodes();
    return res.data;
  }, []);

  const {
    data: discounts,
    loading,
    error,
    reload,
  } = useAsyncData<DiscountCode[]>(fetchDiscounts, [], 5000);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Modal tạo mã giảm giá mới
  const [createOpen, setCreateOpen] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [amountInput, setAmountInput] = useState('50000');
  const [minOrderInput, setMinOrderInput] = useState('300000');
  const [validToInput, setValidToInput] = useState('2027-12-31');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Xóa mã giảm giá
  const [deletingDiscount, setDeletingDiscount] =
    useState<DiscountCode | null>(null);
  const [deleting, setDeleting] = useState(false);

  const activeCount = discounts.filter(
    (d) => d.status === DiscountStatus.ACTIVE
  ).length;
  const expiredCount = discounts.filter(
    (d) => d.status === DiscountStatus.EXPIRED
  ).length;
  const totalUses = discounts.reduce((sum, d) => sum + d.usedCount, 0);

  const filteredDiscounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return discounts.filter((item) => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.code.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [discounts, searchQuery, statusFilter]);

  function openCreateModal() {
    setCodeInput('');
    setAmountInput('50000');
    setMinOrderInput('300000');
    setValidToInput('2027-12-31');
    setCreateError(null);
    setCreateOpen(true);
  }

  async function handleCreateDiscount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateError(null);

    const normalizedCode = codeInput.trim().toUpperCase();
    const amountVnd = Number(amountInput);
    const minOrderVnd = Number(minOrderInput || 0);

    if (!normalizedCode) {
      setCreateError('Vui lòng nhập mã giảm giá.');
      return;
    }
    if (normalizedCode.length > 20) {
      setCreateError('Mã giảm giá tối đa 20 ký tự.');
      return;
    }
    if (!/^[A-Z0-9_-]+$/.test(normalizedCode)) {
      setCreateError('Mã giảm giá chỉ được chứa chữ cái không dấu, số, dấu gạch ngang (-) hoặc gạch dưới (_).');
      return;
    }
    if (!Number.isFinite(amountVnd) || amountVnd <= 0) {
      setCreateError('Số tiền giảm phải lớn hơn 0.');
      return;
    }
    if (!Number.isFinite(minOrderVnd) || minOrderVnd < 0) {
      setCreateError('Giá trị hóa đơn tối thiểu không được âm.');
      return;
    }
    if (!validToInput || validToInput < getTodayIso()) {
      setCreateError('Hạn sử dụng phải từ hôm nay trở đi.');
      return;
    }

    const condition =
      minOrderVnd > 0
        ? `Áp dụng cho hóa đơn từ ${Math.round(minOrderVnd)}`
        : 'Áp dụng cho mọi hóa đơn';

    setCreating(true);
    try {
      const res = await discountService.createDiscountCode({
        code: normalizedCode,
        amountVnd,
        condition,
        validToIso: validToInput,
      });
      setCreateOpen(false);
      setFeedback({
        type: 'success',
        message: `Đã tạo mã giảm giá "${res.data.code}" (${formatVnd(res.data.value)}).`,
      });
      reload();
      if (restaurant) {
        void restaurant.refreshAll({ silent: true });
      }
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : 'Không thể tạo mã giảm giá.'
      );
    } finally {
      setCreating(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingDiscount) return;
    setDeleting(true);
    try {
      await discountService.deleteDiscountCode(deletingDiscount.code);
      setFeedback({
        type: 'success',
        message: `Đã xóa mã giảm giá "${deletingDiscount.code}".`,
      });
      setDeletingDiscount(null);
      reload();
      if (restaurant) {
        void restaurant.refreshAll({ silent: true });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Không thể xóa mã giảm giá.',
      });
      setDeletingDiscount(null);
    } finally {
      setDeleting(false);
    }
  }

  const filterTabs: { value: StatusFilter; label: string }[] = [
    { value: 'ALL', label: 'Tất cả' },
    { value: DiscountStatus.ACTIVE, label: 'Đang áp dụng' },
    { value: DiscountStatus.EXPIRED, label: 'Đã hết hạn' },
  ];

  return (
    <div className="space-y-6">
      {/* Tiêu đề trang */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5 min-w-0">
          <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-[#1F1D1A] text-balance">
            Mã giảm giá
          </h1>
          <p className="text-sm text-[#5E5850] max-w-2xl leading-relaxed">
            Theo dõi, tạo mới và quản lý hiệu lực các chương trình ưu đãi áp
            dụng khi thanh toán hóa đơn.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={reload}
            disabled={loading}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-[#DCD7CE] bg-white px-4 text-sm font-medium text-[#1F1D1A] transition-colors hover:border-[#C2572B]/50 hover:bg-[#FDF5F1] hover:text-[#9A3D18] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C2572B] disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? 'animate-spin text-[#C2572B]' : 'text-[#6E675E]'}`}
              aria-hidden="true"
            />
            <span>Tải lại dữ liệu</span>
          </button>

          {canManageDiscounts && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#C2572B] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#A5451E] cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Tạo mã giảm giá</span>
            </button>
          )}
        </div>
      </div>

      {/* Dải chỉ số tổng hợp */}
      <section
        aria-label="Tổng quan mã giảm giá"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 rounded-xl border border-[#E6E2DC] bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#E6E2DC]"
      >
        <div className="px-5 py-4 space-y-1">
          <p className="text-xs font-medium text-[#6E675E]">
            Tổng mã khuyến mãi
          </p>
          <p className="text-2xl font-bold text-[#1F1D1A] tabular-nums">
            {loading ? '—' : discounts.length}
          </p>
          <p className="text-xs text-[#7A7268]">Toàn bộ chương trình</p>
        </div>
        <div className="px-5 py-4 space-y-1">
          <p className="text-xs font-medium text-[#6E675E]">Đang áp dụng</p>
          <p className="text-2xl font-bold text-[#15803D] tabular-nums">
            {loading ? '—' : activeCount}
          </p>
          <p className="text-xs text-[#7A7268]">Có thể dùng khi thanh toán</p>
        </div>
        <div className="px-5 py-4 space-y-1">
          <p className="text-xs font-medium text-[#6E675E]">Đã hết hạn</p>
          <p className="text-2xl font-bold text-[#B91C1C] tabular-nums">
            {loading ? '—' : expiredCount}
          </p>
          <p className="text-xs text-[#7A7268]">Ngừng hiệu lực tự động</p>
        </div>
        <div className="px-5 py-4 space-y-1">
          <p className="text-xs font-medium text-[#6E675E]">Tổng lượt đã dùng</p>
          <p className="text-2xl font-bold text-[#1F1D1A] tabular-nums">
            {loading ? '—' : totalUses}
          </p>
          <p className="text-xs text-[#7A7268]">Cộng dồn toàn hệ thống</p>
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

      {/* Thanh tìm kiếm và lọc trạng thái */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {filterTabs.map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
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
            placeholder="Tìm mã hoặc tên chương trình..."
            className="h-10 w-full rounded-lg border border-[#DCD7CE] bg-white pl-9 pr-3 text-sm text-[#1F1D1A] placeholder:text-[#9A9186] focus:border-[#C2572B] focus:outline-none focus:ring-2 focus:ring-[#C2572B]/20"
          />
        </div>
      </div>

      {/* Bảng danh sách mã giảm giá */}
      <section className="overflow-hidden rounded-xl border border-[#E6E2DC] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E6E2DC] bg-[#FAF9F7] text-xs font-semibold uppercase tracking-wide text-[#6E675E]">
                <th className="px-5 py-3.5">Mã ưu đãi</th>
                <th className="px-5 py-3.5">Chương trình &amp; điều kiện</th>
                <th className="px-5 py-3.5 text-right">Mức giảm</th>
                <th className="px-5 py-3.5">Hạn sử dụng</th>
                <th className="px-5 py-3.5">Trạng thái</th>
                {canManageDiscounts && (
                  <th className="px-5 py-3.5 text-right">Thao tác</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE7]">
              {loading ? (
                <tr>
                  <td
                    colSpan={canManageDiscounts ? 6 : 5}
                    className="px-5 py-10 text-center text-sm text-[#6E675E]"
                  >
                    Đang tải danh sách mã giảm giá...
                  </td>
                </tr>
              ) : filteredDiscounts.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManageDiscounts ? 6 : 5}
                    className="px-5 py-12 text-center"
                  >
                    <div className="mx-auto flex max-w-sm flex-col items-center gap-2 text-[#6E675E]">
                      <Tag className="h-6 w-6 text-[#A39A8E]" aria-hidden="true" />
                      <p className="font-medium text-[#1F1D1A]">
                        Không tìm thấy mã giảm giá phù hợp
                      </p>
                      <p className="text-xs">
                        Thử thay đổi bộ lọc hoặc bấm Tạo mã giảm giá mới.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredDiscounts.map((row) => (
                  <tr
                    key={row.id}
                    className="transition-colors hover:bg-[#FAF9F7]"
                  >
                    <td className="px-5 py-4 align-top">
                      <span className="inline-flex rounded-md bg-[#FDF5F1] px-2.5 py-1 font-mono text-xs font-semibold text-[#9A3D18] border border-[#F3D7C9]">
                        {row.code}
                      </span>
                    </td>
                    <td className="px-5 py-4 align-top">
                      <p className="font-medium text-[#1F1D1A]">{row.title}</p>
                      {row.description && (
                        <p className="mt-0.5 text-xs text-[#6E675E]">
                          {row.description}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right align-top font-semibold text-[#1F1D1A] tabular-nums">
                      {row.type === DiscountType.PERCENTAGE
                        ? `${row.value}%`
                        : formatVnd(row.value)}
                    </td>
                    <td className="px-5 py-4 align-top text-[#4A453E] tabular-nums">
                      {formatFullDateVi(row.validTo.slice(0, 10))}
                    </td>
                    <td className="px-5 py-4 align-top">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE_STYLE[row.status]}`}
                      >
                        {DISCOUNT_STATUS_LABELS[row.status]}
                      </span>
                    </td>
                    {canManageDiscounts && (
                      <td className="px-5 py-4 text-right align-top">
                        <button
                          type="button"
                          onClick={() => setDeletingDiscount(row)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#FECACA] bg-white px-2.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Xóa</span>
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Tạo mã giảm giá */}
      <Modal
        open={createOpen}
        title="Tạo mã giảm giá mới"
        subtitle="Thiết lập mã ưu đãi áp dụng trực tiếp khi thanh toán hóa đơn"
        onClose={creating ? () => undefined : () => setCreateOpen(false)}
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              disabled={creating}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-[#DCD7CE] bg-white px-4 text-sm font-medium text-[#1F1D1A] hover:bg-[#F2EFEA] cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="discount-create-form"
              disabled={creating}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#C2572B] px-5 text-sm font-semibold text-white hover:bg-[#A5451E] disabled:opacity-60 cursor-pointer"
            >
              {creating && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Lưu mã giảm giá</span>
            </button>
          </>
        }
      >
        <form
          id="discount-create-form"
          onSubmit={handleCreateDiscount}
          className="space-y-4"
        >
          {createError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-[#F3C5C0] bg-[#FEF3F2] px-3 py-2.5 text-sm text-[#B42318]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{createError}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-[#1F1D1A]">
              Mã giảm giá *
            </label>
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="Ví dụ: BEPVIET50K"
              maxLength={20}
              className={`${inputClass} font-mono uppercase`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#1F1D1A]">
                Số tiền giảm (VNĐ) *
              </label>
              <input
                type="number"
                min={1}
                step="any"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#1F1D1A]">
                Đơn tối thiểu (VNĐ)
              </label>
              <input
                type="number"
                min={0}
                step={10000}
                value={minOrderInput}
                onChange={(e) => setMinOrderInput(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-[#1F1D1A]">
              Hạn sử dụng *
            </label>
            <input
              type="date"
              min={getTodayIso()}
              value={validToInput}
              onChange={(e) => setValidToInput(e.target.value)}
              className={inputClass}
            />
          </div>
        </form>
      </Modal>

      {/* Xác nhận xóa mã giảm giá */}
      <ConfirmDialog
        open={Boolean(deletingDiscount)}
        title="Xác nhận xóa mã giảm giá"
        description={
          deletingDiscount
            ? `Bạn có chắc muốn xóa mã "${deletingDiscount.code}"? Mã này sẽ không còn áp dụng được cho các hóa đơn mới.`
            : ''
        }
        confirmLabel="Xóa mã"
        loading={deleting}
        onCancel={() => setDeletingDiscount(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
