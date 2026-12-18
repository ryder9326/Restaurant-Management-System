import { MOCK_DISCOUNT_CODES } from '../mocks';
import {
  ApiResponse,
  DiscountCode,
  DiscountStatus,
  DiscountType,
} from '../types';
import { DiscountValidationResult, evaluateDiscountCode } from '../utils';
import { cloneData, createApiResponse, simulateLatency } from './apiConfig';

let discountStore: DiscountCode[] = cloneData(MOCK_DISCOUNT_CODES);

export interface CreateDiscountRequest {
  code: string;
  title: string;
  description: string;
  type: DiscountType;
  value: number;
  minOrderVnd: number;
  maxDiscountVnd?: number | null;
  usageLimit: number;
  validFrom: string;
  validTo: string;
}

/**
 * GET /api/v1/billing/discounts/active (hoặc /discounts)
 * Thay thế khi nối Java Backend.
 */
export async function getDiscountCodes(): Promise<ApiResponse<DiscountCode[]>> {
  await simulateLatency();
  return createApiResponse(cloneData(discountStore));
}

/**
 * POST /api/v1/billing/discounts
 * Tạo mới mã giảm giá và kiểm tra trùng mã / thời hạn hiệu lực.
 */
export async function createDiscountCode(
  payload: CreateDiscountRequest
): Promise<ApiResponse<DiscountCode>> {
  await simulateLatency();
  const normalizedCode = payload.code.trim().toUpperCase();
  if (!normalizedCode) {
    throw new Error('Vui lòng nhập mã ưu đãi.');
  }
  if (discountStore.some((item) => item.code.toUpperCase() === normalizedCode)) {
    throw new Error(`Mã giảm giá ${normalizedCode} đã tồn tại trên hệ thống.`);
  }
  if (payload.value <= 0) {
    throw new Error('Giá trị ưu đãi phải lớn hơn 0.');
  }
  if (
    payload.type === DiscountType.PERCENTAGE &&
    (payload.value < 1 || payload.value > 100)
  ) {
    throw new Error('Tỉ lệ giảm giá theo phần trăm hợp lệ từ 1% đến 100%.');
  }
  if (payload.validFrom > payload.validTo) {
    throw new Error('Ngày bắt đầu không được lớn hơn ngày kết thúc.');
  }

  const nextId = Math.max(300, ...discountStore.map((d) => d.id)) + 1;
  const created: DiscountCode = {
    id: nextId,
    code: normalizedCode,
    title: payload.title.trim(),
    description: payload.description.trim(),
    type: payload.type,
    value: Math.round(payload.value),
    minOrderVnd: Math.max(0, Math.round(payload.minOrderVnd)),
    maxDiscountVnd:
      payload.type === DiscountType.PERCENTAGE && payload.maxDiscountVnd
        ? Math.round(payload.maxDiscountVnd)
        : null,
    usageLimit: Math.max(1, Math.round(payload.usageLimit)),
    usedCount: 0,
    validFrom: payload.validFrom,
    validTo: payload.validTo,
    status: DiscountStatus.ACTIVE,
  };

  discountStore = [created, ...discountStore];
  return createApiResponse(
    cloneData(created),
    `Đã tạo mã giảm giá ${created.code} thành công`
  );
}

/**
 * PATCH /api/v1/billing/discounts/{id}/status
 * Bật / tạm ngưng hiệu lực mã giảm giá.
 */
export async function updateDiscountStatus(
  id: number,
  status: DiscountStatus
): Promise<ApiResponse<DiscountCode>> {
  await simulateLatency();
  const index = discountStore.findIndex((item) => item.id === id);
  if (index === -1) {
    throw new Error(`Không tìm thấy mã giảm giá mã #${id}.`);
  }
  discountStore[index] = { ...discountStore[index], status };
  return createApiResponse(
    cloneData(discountStore[index]),
    'Đã cập nhật trạng thái mã giảm giá'
  );
}

/**
 * POST /api/discounts/validate
 */
export async function validateDiscountCode(
  code: string,
  subtotalVnd: number
): Promise<ApiResponse<DiscountValidationResult>> {
  await simulateLatency();
  const normalized = code.trim().toUpperCase();
  const found = discountStore.find((item) => item.code.toUpperCase() === normalized);
  if (!found) {
    return createApiResponse(
      {
        valid: false,
        reason: 'Mã giảm giá không tồn tại trên hệ thống.',
        discountAmountVnd: 0,
      },
      'Mã không hợp lệ'
    );
  }
  const result = evaluateDiscountCode(found, subtotalVnd);
  return createApiResponse(result, result.valid ? 'Áp dụng mã thành công' : result.reason);
}
