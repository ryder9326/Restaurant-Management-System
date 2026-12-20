import { useCallback } from 'react';
import { AlertCircle, RefreshCw, TicketPercent } from 'lucide-react';
import { useAsyncData } from '../hooks/useAsyncData';
import { discountService } from '../services';
import { DiscountCode, DiscountStatus, DiscountType } from '../types';
import { DISCOUNT_STATUS_LABELS, formatVnd } from '../utils';

const STATUS_STYLE: Record<DiscountStatus, string> = {
  [DiscountStatus.ACTIVE]: 'bg-[#DCFCE7] text-[#15803D]',
  [DiscountStatus.EXPIRED]: 'bg-[#FEE2E2] text-[#B91C1C]',
  [DiscountStatus.DISABLED]: 'bg-[#EFECE6] text-[#5E5850]',
};

function formatDateVi(isoDate?: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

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
  } = useAsyncData<DiscountCode[]>(fetchDiscounts, []);

  const activeCount = discounts.filter(
    (d) => d.status === DiscountStatus.ACTIVE
  ).length;
  const expiredCount = discounts.filter(
    (d) => d.status === DiscountStatus.EXPIRED
  ).length;
  const totalUses = discounts.reduce((sum, d) => sum + d.usedCount, 0);

  const stats = [
    {
      label: 'Tổng mã khuyến mãi',
      value: discounts.length,
      hint: 'Tất cả chương trình hiện có',
    },
    {
      label: 'Đang áp dụng',
      value: activeCount,
      hint: 'Còn hiệu lực sử dụng',
    },
    {
      label: 'Đã hết hạn',
      value: expiredCount,
      hint: 'Ngừng áp dụng thanh toán',
    },
    {
      label: 'Tổng lượt đã dùng',
      value: totalUses,
      hint: 'Cộng dồn toàn hệ thống',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Tiêu đề trang */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-[#1F1D1A]">
            Mã giảm giá
          </h1>
          <p className="text-sm text-[#5E5850]">
            Theo dõi các chương trình ưu đãi đang áp dụng, điều kiện hóa đơn tối
            thiểu và thời hạn sử dụng.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void reload()}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[#DCD7CE] bg-white px-3.5 text-xs font-semibold text-[#1F1D1A] transition-colors hover:border-[#C2572B]/50 hover:bg-[#FDF5F1] hover:text-[#9A3D18] disabled:opacity-60 cursor-pointer self-start sm:self-auto whitespace-nowrap"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Làm mới</span>
        </button>
      </div>

      {/* Thẻ thống kê tổng quan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-[#E6E2DC] bg-white px-5 py-4 space-y-1"
          >
            <p className="text-xs font-medium text-[#5E5850]">{item.label}</p>
            <p className="font-display text-2xl font-bold text-[#1F1D1A] tabular-nums">
              {item.value}
            </p>
            <p className="text-xs text-[#7A7268]">{item.hint}</p>
          </div>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg border border-[#F3C5C0] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void reload()}
            className="text-xs font-semibold underline underline-offset-2 cursor-pointer whitespace-nowrap"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* Bảng danh sách mã giảm giá */}
      <section className="rounded-xl border border-[#E6E2DC] bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#EFECE6] bg-[#FAF9F7] px-5 py-3.5">
          <h2 className="font-display text-sm font-bold text-[#1F1D1A]">
            Danh sách mã khuyến mãi
          </h2>
          <span className="text-xs font-medium text-[#6E675E] tabular-nums">
            {discounts.length} mã
          </span>
        </div>

        {loading ? (
          <div className="p-5 space-y-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="h-14 rounded-lg bg-[#FAF9F7] animate-pulse"
              />
            ))}
          </div>
        ) : discounts.length === 0 ? (
          <div className="py-14 text-center space-y-2">
            <TicketPercent
              className="mx-auto h-8 w-8 text-[#C9C2B8]"
              aria-hidden="true"
            />
            <p className="text-sm font-medium text-[#4A453E]">
              Chưa có mã giảm giá nào đang hoạt động
            </p>
            <p className="text-xs text-[#7A7268]">
              Kiểm tra thời hạn mã khuyến mãi trong cơ sở dữ liệu hoặc bấm Làm
              mới.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-[#EFECE6] text-left text-xs font-semibold text-[#5E5850]">
                  <th scope="col" className="px-5 py-3 whitespace-nowrap">
                    Mã ưu đãi
                  </th>
                  <th scope="col" className="px-5 py-3">
                    Chương trình
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-right whitespace-nowrap"
                  >
                    Mức giảm
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-right whitespace-nowrap"
                  >
                    Lượt dùng
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-right whitespace-nowrap"
                  >
                    Hạn sử dụng
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-right whitespace-nowrap"
                  >
                    Trạng thái
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6]">
                {discounts.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-[#FAF9F7] transition-colors"
                  >
                    <td className="px-5 py-4 align-middle whitespace-nowrap">
                      <span className="font-mono text-xs font-bold text-[#9A3D18]">
                        {row.code}
                      </span>
                    </td>
                    <td className="px-5 py-4 align-middle">
                      <p className="font-semibold text-[#1F1D1A]">{row.title}</p>
                      <p className="mt-0.5 text-xs text-[#6E675E]">
                        {row.description}
                      </p>
                    </td>
                    <td className="px-5 py-4 align-middle text-right font-semibold text-[#1F1D1A] tabular-nums whitespace-nowrap">
                      {row.type === DiscountType.PERCENTAGE
                        ? `${row.value}%`
                        : formatVnd(row.value)}
                    </td>
                    <td className="px-5 py-4 align-middle text-right text-[#4A453E] tabular-nums whitespace-nowrap">
                      {row.usedCount} / {row.usageLimit}
                    </td>
                    <td className="px-5 py-4 align-middle text-right text-[#4A453E] tabular-nums whitespace-nowrap">
                      {formatDateVi(row.validTo)}
                    </td>
                    <td className="px-5 py-4 align-middle text-right whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-md px-2.5 py-1 text-xs font-semibold ${STATUS_STYLE[row.status]}`}
                      >
                        {DISCOUNT_STATUS_LABELS[row.status]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}