import { useCallback, useMemo, useState } from 'react';
import { AlertCircle, RefreshCw, Search, Tag } from 'lucide-react';
import { useAsyncData } from '../hooks/useAsyncData';
import { discountService } from '../services';
import { DiscountCode, DiscountStatus, DiscountType } from '../types';
import { DISCOUNT_STATUS_LABELS, formatVnd } from '../utils';

type StatusFilter = 'ALL' | DiscountStatus;

const STATUS_BADGE_STYLE: Record<DiscountStatus, string> = {
  [DiscountStatus.ACTIVE]: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
  [DiscountStatus.EXPIRED]: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
  [DiscountStatus.DISABLED]: 'bg-[#F5F3EF] text-[#6E675E] border-[#E6E2DC]',
};

export function DiscountsPage() {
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

  const filterTabs: { value: StatusFilter; label: string }[] = [
    { value: 'ALL', label: 'Tất cả' },
    { value: DiscountStatus.ACTIVE, label: 'Đang áp dụng' },
    { value: DiscountStatus.EXPIRED, label: 'Đã hết hạn' },
    { value: DiscountStatus.DISABLED, label: 'Tạm ngưng' },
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
            Theo dõi danh sách chương trình ưu đãi, mức giảm giá, điều kiện áp
            dụng và số lượt sử dụng trên toàn hệ thống.
          </p>
        </div>

        <button
          type="button"
          onClick={reload}
          disabled={loading}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-[#DCD7CE] bg-white px-4 text-sm font-medium text-[#1F1D1A] transition-colors hover:border-[#C2572B]/50 hover:bg-[#FDF5F1] hover:text-[#9A3D18] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C2572B] disabled:opacity-60 cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? 'animate-spin text-[#C2572B]' : 'text-[#6E675E]'}`}
            aria-hidden="true"
          />
          <span>Tải lại dữ liệu</span>
        </button>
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
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E6E2DC] bg-[#FAF9F7] text-xs font-semibold uppercase tracking-wide text-[#6E675E]">
                <th className="px-5 py-3.5">Mã ưu đãi</th>
                <th className="px-5 py-3.5">Chương trình</th>
                <th className="px-5 py-3.5 text-right">Mức giảm</th>
                <th className="px-5 py-3.5 text-right">Lượt dùng</th>
                <th className="px-5 py-3.5">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE7]">
              {loading ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-10 text-center text-sm text-[#6E675E]"
                  >
                    Đang tải danh sách mã giảm giá...
                  </td>
                </tr>
              ) : filteredDiscounts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center gap-2 text-[#6E675E]">
                      <Tag className="h-6 w-6 text-[#A39A8E]" aria-hidden="true" />
                      <p className="font-medium text-[#1F1D1A]">
                        Không tìm thấy mã giảm giá phù hợp
                      </p>
                      <p className="text-xs">
                        Thử thay đổi bộ lọc trạng thái hoặc từ khóa tìm kiếm.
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
                    <td className="px-5 py-4 text-right align-top text-[#4A453E] tabular-nums">
                      {row.usedCount} / {row.usageLimit}
                    </td>
                    <td className="px-5 py-4 align-top">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE_STYLE[row.status]}`}
                      >
                        {DISCOUNT_STATUS_LABELS[row.status]}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
