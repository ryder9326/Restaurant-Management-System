import {
  ApiResponse,
  CustomerSummary,
  UpsertCustomerRequest,
} from '../types';
import { normalizePhoneDigits } from '../utils';
import { apiRequest } from './apiConfig';

interface BackendKhachHangDTO {
  maKH: string;
  hoVaTen: string;
  sdt?: string | null;
  ghiChu?: string | null;
}

interface BackendCustomerSummaryDTO extends BackendKhachHangDTO {
  soHoaDonDaThanhToan: number;
  tongChiTieu: number;
  soLuotDatBan: number;
  maGiamGiaDaDung?: string[] | null;
}

interface BackendPageResponse<T> {
  content?: T[];
  items?: T[];
  data?: T[];
}

function extractList<T>(pageData: BackendPageResponse<T> | T[]): T[] {
  if (Array.isArray(pageData)) return pageData;
  return pageData?.content ?? pageData?.items ?? pageData?.data ?? [];
}

function mapSummary(dto: BackendCustomerSummaryDTO): CustomerSummary {
  return {
    code: dto.maKH,
    fullName: dto.hoVaTen,
    phone: dto.sdt ?? null,
    note: dto.ghiChu ?? null,
    paidInvoiceCount: Number(dto.soHoaDonDaThanhToan) || 0,
    totalSpentVnd: Math.round(Number(dto.tongChiTieu) || 0),
    reservationCount: Number(dto.soLuotDatBan) || 0,
    usedDiscountCodes: Array.isArray(dto.maGiamGiaDaDung)
      ? dto.maGiamGiaDaDung
      : [],
  };
}

export async function getCustomerSummaries(
  keyword = ''
): Promise<ApiResponse<CustomerSummary[]>> {
  const query = new URLSearchParams({
    page: '0',
    size: '200',
    sortBy: 'maKH',
  });
  if (keyword.trim()) {
    query.set('keyword', keyword.trim());
  }

  const res = await apiRequest<
    BackendPageResponse<BackendCustomerSummaryDTO> | BackendCustomerSummaryDTO[]
  >(`/reservations/customers/summary?${query.toString()}`, {
    method: 'GET',
  });

  return {
    ...res,
    data: extractList(res.data).map(mapSummary),
  };
}

export async function getCustomerByPhone(
  phone: string
): Promise<ApiResponse<{ code: string; fullName: string; phone: string | null; note: string | null }>> {
  const cleanPhone = normalizePhoneDigits(phone);
  const res = await apiRequest<BackendKhachHangDTO>(
    `/reservations/customers/by-phone?sdt=${encodeURIComponent(cleanPhone)}`,
    { method: 'GET' }
  );

  return {
    ...res,
    data: {
      code: res.data.maKH,
      fullName: res.data.hoVaTen,
      phone: res.data.sdt ?? null,
      note: res.data.ghiChu ?? null,
    },
  };
}

export async function createCustomer(
  payload: UpsertCustomerRequest
): Promise<ApiResponse<CustomerSummary>> {
  const cleanPhone = normalizePhoneDigits(payload.phone);
  const res = await apiRequest<BackendKhachHangDTO>('/reservations/customers', {
    method: 'POST',
    body: {
      maKH: payload.code?.trim().toUpperCase() || undefined,
      hoVaTen: payload.fullName.trim(),
      sdt: cleanPhone || undefined,
      ghiChu: payload.note?.trim() || undefined,
    },
  });

  return {
    ...res,
    data: {
      code: res.data.maKH,
      fullName: res.data.hoVaTen,
      phone: res.data.sdt ?? null,
      note: res.data.ghiChu ?? null,
      paidInvoiceCount: 0,
      totalSpentVnd: 0,
      reservationCount: 0,
      usedDiscountCodes: [],
    },
  };
}

export async function updateCustomer(
  code: string,
  payload: UpsertCustomerRequest
): Promise<ApiResponse<CustomerSummary>> {
  const cleanPhone = normalizePhoneDigits(payload.phone);
  const res = await apiRequest<BackendKhachHangDTO>(
    `/reservations/customers/${encodeURIComponent(code)}`,
    {
      method: 'PUT',
      body: {
        maKH: code,
        hoVaTen: payload.fullName.trim(),
        sdt: cleanPhone || undefined,
        ghiChu: payload.note?.trim() || undefined,
      },
    }
  );

  return {
    ...res,
    data: {
      code: res.data.maKH,
      fullName: res.data.hoVaTen,
      phone: res.data.sdt ?? null,
      note: res.data.ghiChu ?? null,
      paidInvoiceCount: 0,
      totalSpentVnd: 0,
      reservationCount: 0,
      usedDiscountCodes: [],
    },
  };
}
