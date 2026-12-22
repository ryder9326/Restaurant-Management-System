import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Eye,
  Printer,
  ReceiptText,
  Search,
  Tag,
} from 'lucide-react';
import {
  BackendInvoiceDetailResponse,
  getInvoiceDetail,
} from '../../services/invoiceService';
import {
  Invoice,
  OrderItem,
  OrderItemStatus,
  PaymentMethod,
} from '../../types';
import {
  formatDateTimeVi,
  formatVnd,
  PAYMENT_METHOD_LABELS,
} from '../../utils';
import { Modal } from '../common/Modal';
import { ReceiptSnapshot } from './ThermalReceiptModal';

interface PaidInvoicesSectionProps {
  invoices: Invoice[];
  loading: boolean;
  externalSelectedInvoice?: Invoice | null;
  onClearExternalSelected?: () => void;
  onReprintReceipt: (snapshot: ReceiptSnapshot) => void;
}

export function PaidInvoicesSection({
  invoices,
  loading,
  externalSelectedInvoice,
  onClearExternalSelected,
  onReprintReceipt,
}: PaidInvoicesSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [methodFilter, setMethodFilter] = useState<'ALL' | PaymentMethod>('ALL');

  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailData, setDetailData] =
    useState<BackendInvoiceDetailResponse | null>(null);

  useEffect(() => {
    if (externalSelectedInvoice) {
      setSelectedInvoice(externalSelectedInvoice);
    }
  }, [externalSelectedInvoice]);

  useEffect(() => {
    if (!selectedInvoice) {
      setDetailData(null);
      setDetailError(null);
      setDetailLoading(false);
      return;
    }

    let cancelled = false;
    setDetailLoading(true);
    setDetailError(null);
    setDetailData(null);

    getInvoiceDetail(selectedInvoice.invoiceCode)
      .then((res) => {
        if (!cancelled) {
          setDetailData(res.data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setDetailError(
            err instanceof Error
              ? err.message
              : 'Không thể tải chi tiết món ăn của hóa đơn.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setDetailLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedInvoice]);

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (methodFilter !== 'ALL' && inv.paymentMethod !== methodFilter) {
        return false;
      }
      if (!q) return true;
      return (
        inv.invoiceCode.toLowerCase().includes(q) ||
        inv.orderCode.toLowerCase().includes(q) ||
        inv.tableName.toLowerCase().includes(q) ||
        inv.cashierName.toLowerCase().includes(q) ||
        (inv.discountCode ?? '').toLowerCase().includes(q)
      );
    });
  }, [invoices, searchQuery, methodFilter]);

  const totalRevenueVnd = useMemo(
    () =>
      filteredInvoices.reduce((sum, inv) => sum + inv.totalAmountVnd, 0),
    [filteredInvoices]
  );

  function handleCloseModal() {
    setSelectedInvoice(null);
    onClearExternalSelected?.();
  }

  function handleReprint() {
    if (!selectedInvoice) return;
    const mappedItems: OrderItem[] = (detailData?.chiTietMonAn ?? []).map(
      (item, idx) => ({
        id: idx + 1,
        orderId: selectedInvoice.orderId,
        menuItemId: idx + 1,
        menuItemName: item.tenMon,
        quantity: item.soLuong,
        unitPriceVnd: Number(item.donGia) || 0,
        lineTotalVnd: Number(item.thanhTien) || 0,
        status: OrderItemStatus.COMPLETED,
      })
    );

    const discountCodes = detailData?.danhSachMaGiamGia ?? [];
    const invoiceForReceipt: Invoice = {
      ...selectedInvoice,
      discountCode:
        selectedInvoice.discountCode ||
        (discountCodes.length > 0 ? discountCodes.join(', ') : null),
    };

    onReprintReceipt({
      invoice: invoiceForReceipt,
      items: mappedItems,
      guestCount: 1,
      isReprint: true,
    });
  }

  return (
    <section
      aria-label="Lịch sử hóa đơn đã thanh toán"
      className="rounded-xl border border-[#E6E2DC] bg-white overflow-hidden"
    >
      {/* Thanh tiêu đề & bộ lọc */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E2DC] bg-[#FAF9F7] px-5 py-4">
        <div>
          <h2 className="font-display text-base font-bold text-[#1F1D1A]">
            Lịch sử hóa đơn đã thanh toán
          </h2>
          <p className="text-xs text-[#6E675E]">
            Hiển thị <strong className="text-[#1F1D1A]">{filteredInvoices.length}</strong> /{' '}
            {invoices.length} hóa đơn · Tổng thu:{' '}
            <strong className="text-[#15803D] tabular-nums">
              {formatVnd(totalRevenueVnd)}
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A8378]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm mã HĐ, bàn, khách hàng..."
              className="h-9 w-60 rounded-lg border border-[#DCD7CE] bg-white pl-9 pr-3 text-xs text-[#1F1D1A] placeholder:text-[#8A8378] focus:border-[#C2572B] focus:outline-none"
            />
          </div>

          <select
            aria-label="Lọc phương thức thanh toán"
            value={methodFilter}
            onChange={(e) =>
              setMethodFilter(e.target.value as 'ALL' | PaymentMethod)
            }
            className="h-9 rounded-lg border border-[#DCD7CE] bg-white px-3 text-xs font-medium text-[#1F1D1A] focus:border-[#C2572B] focus:outline-none cursor-pointer"
          >
            <option value="ALL">Tất cả phương thức</option>
            <option value={PaymentMethod.CASH}>
              {PAYMENT_METHOD_LABELS[PaymentMethod.CASH]}
            </option>
            <option value={PaymentMethod.BANK_TRANSFER}>
              {PAYMENT_METHOD_LABELS[PaymentMethod.BANK_TRANSFER]}
            </option>
            <option value={PaymentMethod.CARD}>
              {PAYMENT_METHOD_LABELS[PaymentMethod.CARD]}
            </option>
            <option value={PaymentMethod.E_WALLET}>
              {PAYMENT_METHOD_LABELS[PaymentMethod.E_WALLET]}
            </option>
          </select>
        </div>
      </div>

      {/* Bảng danh sách hóa đơn đã thanh toán */}
      {loading ? (
        <div className="p-6 space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-10 w-full rounded-lg bg-[#EFECE6] animate-pulse"
            />
          ))}
        </div>
      ) : filteredInvoices.length === 0 ? (
        <div className="p-10 text-center space-y-2">
          <ReceiptText
            className="mx-auto h-8 w-8 text-[#C9C2B8]"
            aria-hidden="true"
          />
          <p className="text-sm font-medium text-[#5E5850]">
            Không tìm thấy hóa đơn đã thanh toán nào
          </p>
          <p className="text-xs text-[#7A7268]">
            Thử đổi từ khóa tìm kiếm hoặc bộ lọc phương thức thanh toán.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E6E2DC] bg-[#FAF9F7] text-[11px] font-semibold uppercase tracking-wide text-[#6E675E]">
                <th className="px-4 py-3">Mã hóa đơn</th>
                <th className="px-4 py-3">Bàn / Khách hàng</th>
                <th className="px-4 py-3">Thu ngân</th>
                <th className="px-4 py-3">Phương thức</th>
                <th className="px-4 py-3 text-right">Giảm giá</th>
                <th className="px-4 py-3 text-right">Tổng thanh toán</th>
                <th className="px-4 py-3">Thời gian</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE6]">
              {filteredInvoices.map((inv) => (
                <tr
                  key={inv.id}
                  onClick={() => setSelectedInvoice(inv)}
                  className="hover:bg-[#FDF5F1]/70 transition-colors cursor-pointer"
                >
                  <td className="px-4 py-3 font-mono font-semibold text-[#1F1D1A] whitespace-nowrap">
                    {inv.invoiceCode}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#1F1D1A]">{inv.tableName}</p>
                    <p className="font-mono text-[11px] text-[#7A7268]">
                      {inv.orderCode}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-[#5E5850] whitespace-nowrap">
                    {inv.cashierName}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="inline-flex items-center rounded-full border border-[#E6E2DC] bg-[#FAF9F7] px-2.5 py-0.5 text-[11px] font-medium text-[#4A453F]">
                      {inv.paymentMethod
                        ? PAYMENT_METHOD_LABELS[inv.paymentMethod]
                        : 'Đã thanh toán'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-[#15803D] whitespace-nowrap">
                    {inv.discountAmountVnd > 0
                      ? `-${formatVnd(inv.discountAmountVnd)}`
                      : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-display font-bold text-[#9A3D18] tabular-nums whitespace-nowrap">
                    {formatVnd(inv.totalAmountVnd)}
                  </td>
                  <td className="px-4 py-3 text-[#6E675E] tabular-nums whitespace-nowrap">
                    {formatDateTimeVi(inv.paidAt ?? inv.issuedAt)}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedInvoice(inv);
                      }}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#DCD7CE] bg-white px-2.5 text-xs font-medium text-[#1F1D1A] hover:border-[#C2572B] hover:text-[#9A3D18] transition-colors cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Xem chi tiết</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal chi tiết hóa đơn đã thanh toán */}
      <Modal
        open={selectedInvoice !== null}
        title={
          selectedInvoice
            ? `Chi tiết hóa đơn ${selectedInvoice.invoiceCode}`
            : 'Chi tiết hóa đơn'
        }
        subtitle={
          selectedInvoice
            ? `${selectedInvoice.tableName} · ${selectedInvoice.orderCode}`
            : undefined
        }
        onClose={handleCloseModal}
        maxWidthClass="max-w-2xl"
        footer={
          selectedInvoice ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleCloseModal}
                className="inline-flex h-9 items-center rounded-lg border border-[#DCD7CE] bg-white px-4 text-xs font-medium text-[#1F1D1A] hover:bg-[#F2EFEA] cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="button"
                disabled={detailLoading}
                onClick={handleReprint}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#C2572B] px-4 text-xs font-semibold text-white hover:bg-[#A5451E] disabled:opacity-55 cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                <span>In lại hóa đơn</span>
              </button>
            </div>
          ) : undefined
        }
      >
        {selectedInvoice && (
          <div className="space-y-5">
            {/* Thông tin chung */}
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-lg border border-[#E6E2DC] bg-[#FAF9F7] p-4 text-xs">
              <div>
                <dt className="text-[#6E675E]">Mã hóa đơn</dt>
                <dd className="mt-0.5 font-mono font-bold text-[#1F1D1A]">
                  {selectedInvoice.invoiceCode}
                </dd>
              </div>
              <div>
                <dt className="text-[#6E675E]">Bàn / Khách hàng</dt>
                <dd className="mt-0.5 font-semibold text-[#1F1D1A]">
                  {selectedInvoice.tableName}
                </dd>
              </div>
              <div>
                <dt className="text-[#6E675E]">Thu ngân</dt>
                <dd className="mt-0.5 font-medium text-[#1F1D1A]">
                  {selectedInvoice.cashierName}
                </dd>
              </div>
              <div>
                <dt className="text-[#6E675E]">Phương thức</dt>
                <dd className="mt-0.5 font-medium text-[#1F1D1A]">
                  {selectedInvoice.paymentMethod
                    ? PAYMENT_METHOD_LABELS[selectedInvoice.paymentMethod]
                    : 'Đã thanh toán'}
                </dd>
              </div>
              <div>
                <dt className="text-[#6E675E]">Thời gian thanh toán</dt>
                <dd className="mt-0.5 font-medium text-[#1F1D1A] tabular-nums">
                  {formatDateTimeVi(
                    selectedInvoice.paidAt ?? selectedInvoice.issuedAt
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[#6E675E]">Trạng thái</dt>
                <dd className="mt-0.5 font-semibold text-[#15803D]">
                  Đã thanh toán
                </dd>
              </div>
            </dl>

            {/* Mã giảm giá & mã đặt bàn (nếu có) */}
            {((detailData?.danhSachMaGiamGia?.length ?? 0) > 0 ||
              (detailData?.danhSachMaDatBan?.length ?? 0) > 0 ||
              selectedInvoice.discountCode) && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {(detailData?.danhSachMaGiamGia &&
                detailData.danhSachMaGiamGia.length > 0
                  ? detailData.danhSachMaGiamGia
                  : selectedInvoice.discountCode
                    ? [selectedInvoice.discountCode]
                    : []
                ).map((code) => (
                  <span
                    key={code}
                    className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF3] border border-[#BBF7D0] px-2.5 py-0.5 font-mono font-semibold text-[#15803D]"
                  >
                    <Tag className="h-3 w-3" aria-hidden="true" />
                    {code}
                  </span>
                ))}
                {(detailData?.danhSachMaDatBan ?? []).map((bookingCode) => (
                  <span
                    key={bookingCode}
                    className="inline-flex items-center rounded-full bg-[#FAF9F7] border border-[#E6E2DC] px-2.5 py-0.5 font-mono text-[#5E5850]"
                  >
                    Đặt bàn: {bookingCode}
                  </span>
                ))}
              </div>
            )}

            {/* Bảng chi tiết món ăn */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#6E675E]">
                Danh sách món ăn trong hóa đơn
              </h3>

              {detailLoading ? (
                <div className="space-y-2 py-4">
                  <div className="h-8 w-full rounded bg-[#EFECE6] animate-pulse" />
                  <div className="h-8 w-full rounded bg-[#EFECE6] animate-pulse" />
                </div>
              ) : detailError ? (
                <div className="flex items-center gap-2 rounded-lg border border-[#F5C6CB] bg-[#FFF5F5] px-3.5 py-2.5 text-xs text-[#9B1C1C]">
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{detailError}</span>
                </div>
              ) : !detailData || detailData.chiTietMonAn.length === 0 ? (
                <p className="rounded-lg border border-[#E6E2DC] bg-[#FAF9F7] px-4 py-4 text-center text-xs text-[#6E675E]">
                  Không có dữ liệu chi tiết món ăn cho hóa đơn này.
                </p>
              ) : (
                <div className="overflow-hidden rounded-lg border border-[#E6E2DC]">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E6E2DC] bg-[#FAF9F7] text-[11px] font-semibold text-[#6E675E]">
                        <th className="px-3.5 py-2.5">Món ăn</th>
                        <th className="px-3.5 py-2.5 text-center">SL</th>
                        <th className="px-3.5 py-2.5 text-right">Đơn giá</th>
                        <th className="px-3.5 py-2.5 text-right">Thành tiền</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE6]">
                      {detailData.chiTietMonAn.map((item) => (
                        <tr key={item.maMon}>
                          <td className="px-3.5 py-2.5">
                            <p className="font-medium text-[#1F1D1A]">
                              {item.tenMon}
                            </p>
                            <p className="font-mono text-[10px] text-[#8A8378]">
                              {item.maMon}
                            </p>
                          </td>
                          <td className="px-3.5 py-2.5 text-center font-semibold tabular-nums text-[#1F1D1A]">
                            {item.soLuong}
                          </td>
                          <td className="px-3.5 py-2.5 text-right tabular-nums text-[#5E5850]">
                            {formatVnd(Number(item.donGia) || 0)}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-semibold tabular-nums text-[#1F1D1A]">
                            {formatVnd(Number(item.thanhTien) || 0)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Tổng kết tiền */}
            <dl className="space-y-2 rounded-lg border border-[#E6E2DC] bg-[#FAF9F7] p-4 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-[#5E5850]">Tạm tính tiền món</dt>
                <dd className="font-medium tabular-nums text-[#1F1D1A]">
                  {formatVnd(selectedInvoice.subtotalVnd)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#5E5850]">Giảm giá</dt>
                <dd className="font-medium tabular-nums text-[#15803D]">
                  -{formatVnd(selectedInvoice.discountAmountVnd)}
                </dd>
              </div>
              {selectedInvoice.vatAmountVnd > 0 && (
                <div className="flex items-center justify-between">
                  <dt className="text-[#5E5850]">
                    Thuế VAT ({Math.round(selectedInvoice.vatRate * 100)}%)
                  </dt>
                  <dd className="font-medium tabular-nums text-[#1F1D1A]">
                    {formatVnd(selectedInvoice.vatAmountVnd)}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-[#E6E2DC] pt-2.5 text-sm">
                <dt className="font-bold text-[#1F1D1A]">Tổng đã thanh toán</dt>
                <dd className="font-display text-base font-bold text-[#9A3D18] tabular-nums">
                  {formatVnd(selectedInvoice.totalAmountVnd)}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </Modal>
    </section>
  );
}