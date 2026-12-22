import { FormEvent, useCallback, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  UserRound,
} from 'lucide-react';
import { Modal } from '../components/common/Modal';
import { useAsyncData } from '../hooks/useAsyncData';
import { customerService } from '../services';
import { CustomerSummary, UpsertCustomerRequest } from '../types';
import { formatVnd, normalizePhoneDigits } from '../utils';

const inputClass =
  'h-10 w-full rounded-lg border border-[#DCD7CE] bg-white px-3 text-sm text-[#1F1D1A] placeholder:text-[#8A8378] transition-colors focus:border-[#C2572B] focus:outline-none focus:ring-2 focus:ring-[#C2572B]/20';

export function CustomersPage() {
  const [searchQuery, setSearchQuery] = useState('');

  const fetchCustomers = useCallback(async () => {
    const res = await customerService.getCustomerSummaries(searchQuery);
    return res.data;
  }, [searchQuery]);

  const {
    data: customers,
    loading,
    error,
    reload,
  } = useAsyncData<CustomerSummary[]>(fetchCustomers, [], 10000);

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] =
    useState<CustomerSummary | null>(null);
  const [formState, setFormState] = useState<UpsertCustomerRequest>({
    code: '',
    fullName: '',
    phone: '',
    note: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const payingCustomersCount = useMemo(
    () => customers.filter((c) => c.paidInvoiceCount > 0).length,
    [customers]
  );

  const totalSpentAll = useMemo(
    () => customers.reduce((sum, c) => sum + c.totalSpentVnd, 0),
    [customers]
  );

  const totalVoucherUses = useMemo(
    () =>
      customers.reduce((sum, c) => sum + c.usedDiscountCodes.length, 0),
    [customers]
  );

  function openCreateModal() {
    setEditingCustomer(null);
    setFormError(null);
    setFormState({ code: '', fullName: '', phone: '', note: '' });
    setModalOpen(true);
  }

  function openEditModal(customer: CustomerSummary) {
    setEditingCustomer(customer);
    setFormError(null);
    setFormState({
      code: customer.code,
      fullName: customer.fullName,
      phone: customer.phone ?? '',
      note: customer.note ?? '',
    });
    setModalOpen(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (formState.fullName.trim().length < 2) {
      setFormError('Vui lòng nhập họ tên khách hàng (tối thiểu 2 ký tự).');
      return;
    }
    const cleanPhone = normalizePhoneDigits(formState.phone);
    if (cleanPhone && !/^(0|\+84)\d{8,10}$/.test(cleanPhone)) {
      setFormError('Số điện thoại không đúng định dạng Việt Nam.');
      return;
    }
    if (!editingCustomer && !cleanPhone) {
      setFormError('Vui lòng nhập số điện thoại để đăng ký khách hàng.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingCustomer) {
        const res = await customerService.updateCustomer(editingCustomer.code, {
          ...formState,
          phone: cleanPhone,
        });
        setFeedback({
          type: 'success',
          message: `Đã cập nhật khách hàng "${res.data.fullName}" (${res.data.code}).`,
        });
      } else {
        const res = await customerService.createCustomer({
          ...formState,
          phone: cleanPhone,
        });
        setFeedback({
          type: 'success',
          message: `Đã thêm khách hàng mới "${res.data.fullName}" với mã ${res.data.code}.`,
        });
      }
      setModalOpen(false);
      reload();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Không thể lưu thông tin khách hàng.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Tiêu đề trang */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5 min-w-0">
          <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-[#1F1D1A]">
            Quản lý khách hàng
          </h1>
          <p className="text-sm text-[#5E5850] max-w-2xl leading-relaxed">
            Lưu trữ hồ sơ khách hàng, số điện thoại, ghi chú sở thích/dị ứng và
            theo dõi trực tiếp lịch sử chi tiêu, mã giảm giá đã sử dụng từ cơ sở
            dữ liệu.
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
            <span>Thêm khách hàng</span>
          </button>
        </div>
      </div>

      {/* Chỉ số tổng quan */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 rounded-xl border border-[#E6E2DC] bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#E6E2DC]">
        <div className="px-5 py-4 space-y-1">
          <p className="text-xs font-medium text-[#6E675E]">Tổng khách hàng</p>
          <p className="text-2xl font-bold text-[#1F1D1A] tabular-nums">
            {loading ? '—' : customers.length}
          </p>
          <p className="text-xs text-[#7A7268]">Quản lý theo SĐT</p>
        </div>
        <div className="px-5 py-4 space-y-1">
          <p className="text-xs font-medium text-[#6E675E]">Đã từng thanh toán</p>
          <p className="text-2xl font-bold text-[#15803D] tabular-nums">
            {loading ? '—' : payingCustomersCount}
          </p>
          <p className="text-xs text-[#7A7268]">Có hóa đơn đã tất toán</p>
        </div>
        <div className="px-5 py-4 space-y-1">
          <p className="text-xs font-medium text-[#6E675E]">Tổng chi tiêu</p>
          <p className="text-2xl font-bold text-[#9A3D18] tabular-nums">
            {loading ? '—' : formatVnd(totalSpentAll)}
          </p>
          <p className="text-xs text-[#7A7268]">Cộng dồn hóa đơn đã trả</p>
        </div>
        <div className="px-5 py-4 space-y-1">
          <p className="text-xs font-medium text-[#6E675E]">Lượt dùng ưu đãi</p>
          <p className="text-2xl font-bold text-[#1F1D1A] tabular-nums">
            {loading ? '—' : totalVoucherUses}
          </p>
          <p className="text-xs text-[#7A7268]">Ghi nhận theo mã KH</p>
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

      {/* Tìm kiếm */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-80">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8378]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo mã KH, họ tên hoặc SĐT..."
            className="h-10 w-full rounded-lg border border-[#DCD7CE] bg-white pl-9 pr-3 text-sm text-[#1F1D1A] placeholder:text-[#9A9186] focus:border-[#C2572B] focus:outline-none focus:ring-2 focus:ring-[#C2572B]/20"
          />
        </div>
        <p className="text-xs text-[#6E675E] tabular-nums">
          Tổng số: {customers.length} khách hàng
        </p>
      </div>

      {/* Bảng khách hàng */}
      <section className="overflow-hidden rounded-xl border border-[#E6E2DC] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E6E2DC] bg-[#FAF9F7] text-xs font-semibold uppercase tracking-wide text-[#6E675E]">
                <th className="px-5 py-3.5">Mã KH</th>
                <th className="px-5 py-3.5">Khách hàng &amp; Ghi chú</th>
                <th className="px-5 py-3.5">Số điện thoại</th>
                <th className="px-5 py-3.5 text-right">Đặt bàn / Hóa đơn</th>
                <th className="px-5 py-3.5 text-right">Tổng chi tiêu</th>
                <th className="px-5 py-3.5">Mã đã dùng</th>
                <th className="px-5 py-3.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE7]">
              {loading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-10 text-center text-sm text-[#6E675E]"
                  >
                    Đang tải danh sách khách hàng...
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center gap-2 text-[#6E675E]">
                      <UserRound className="h-6 w-6 text-[#A39A8E]" aria-hidden="true" />
                      <p className="font-medium text-[#1F1D1A]">
                        Không tìm thấy khách hàng phù hợp
                      </p>
                      <p className="text-xs">
                        Thử đổi từ khóa tìm kiếm hoặc bấm Thêm khách hàng mới.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                customers.map((customer) => (
                  <tr
                    key={customer.code}
                    className="transition-colors hover:bg-[#FAF9F7]"
                  >
                    <td className="px-5 py-4 font-mono text-xs font-semibold text-[#9A3D18] whitespace-nowrap">
                      {customer.code}
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-medium text-[#1F1D1A]">
                        {customer.fullName}
                      </p>
                      {customer.note && (
                        <p className="mt-0.5 text-xs text-[#6E675E]">
                          {customer.note}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-[#4A453E] whitespace-nowrap">
                      {customer.phone || '—'}
                    </td>
                    <td className="px-5 py-4 text-right tabular-nums text-[#4A453E] whitespace-nowrap">
                      {customer.reservationCount} đặt / {customer.paidInvoiceCount} HĐ
                    </td>
                    <td className="px-5 py-4 text-right font-semibold tabular-nums text-[#1F1D1A] whitespace-nowrap">
                      {formatVnd(customer.totalSpentVnd)}
                    </td>
                    <td className="px-5 py-4">
                      {customer.usedDiscountCodes.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {customer.usedDiscountCodes.map((code) => (
                            <span
                              key={code}
                              className="inline-flex rounded border border-[#F3D7C9] bg-[#FDF5F1] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#9A3D18]"
                            >
                              {code}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-[#8A8378]">Chưa dùng</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(customer)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DCD7CE] bg-white px-2.5 text-xs font-medium text-[#1F1D1A] hover:bg-[#F2EFEA] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Sửa</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Thêm / Sửa khách hàng */}
      <Modal
        open={modalOpen}
        title={editingCustomer ? 'Cập nhật khách hàng' : 'Thêm khách hàng mới'}
        subtitle={
          editingCustomer
            ? `Chỉnh sửa thông tin khách hàng ${editingCustomer.code}`
            : 'Để trống Mã khách hàng để hệ thống tự cấp mã tăng dần từ cơ sở dữ liệu'
        }
        onClose={submitting ? () => undefined : () => setModalOpen(false)}
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              disabled={submitting}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-[#DCD7CE] bg-white px-4 text-sm font-medium text-[#1F1D1A] hover:bg-[#F2EFEA] cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="customer-upsert-form"
              disabled={submitting}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#C2572B] px-5 text-sm font-semibold text-white hover:bg-[#A5451E] disabled:opacity-60 cursor-pointer"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{editingCustomer ? 'Lưu thay đổi' : 'Thêm khách hàng'}</span>
            </button>
          </>
        }
      >
        <form
          id="customer-upsert-form"
          onSubmit={handleSubmit}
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
                Mã khách hàng
              </label>
              <input
                type="text"
                value={editingCustomer ? (formState.code ?? '') : 'Tự tăng từ MySQL'}
                disabled
                className={`${inputClass} font-mono disabled:bg-[#EFECE6] disabled:text-[#6E675E]`}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#1F1D1A]">
                Số điện thoại *
              </label>
              <input
                type="tel"
                value={formState.phone}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, phone: e.target.value }))
                }
                placeholder="0912345678"
                className={`${inputClass} font-mono`}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-[#1F1D1A]">
              Họ và tên *
            </label>
            <input
              type="text"
              value={formState.fullName}
              onChange={(e) =>
                setFormState((p) => ({ ...p, fullName: e.target.value }))
              }
              placeholder="Ví dụ: Nguyễn Minh Anh"
              className={inputClass}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-[#1F1D1A]">
              Ghi chú (VIP, dị ứng, sở thích...)
            </label>
            <textarea
              rows={3}
              value={formState.note ?? ''}
              onChange={(e) =>
                setFormState((p) => ({ ...p, note: e.target.value }))
              }
              placeholder="Ví dụ: Dị ứng hải sản, thích ngồi gần cửa sổ..."
              className="w-full rounded-lg border border-[#DCD7CE] bg-white p-3 text-sm text-[#1F1D1A] placeholder:text-[#8A8378] focus:border-[#C2572B] focus:outline-none focus:ring-2 focus:ring-[#C2572B]/20"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
