import { User, UserRole } from '../types';

const BILLING_ALLOWED_BACKEND_ROLES = new Set([
  'ADMIN',
  'MANAGER',
  'CASHIER',
]);

const ORDERS_ALLOWED_BACKEND_ROLES = new Set([
  'ADMIN',
  'MANAGER',
  'WAITER',
  'CASHIER',
  'INVENTORY_STAFF',
]);

function normalizeBackendRole(backendRole?: string): string | null {
  if (!backendRole) return null;
  return backendRole.trim().toUpperCase().replace(/^ROLE_/, '');
}

/**
 * Chỉ Quản trị viên, Quản lý và Thu ngân được truy cập Hóa đơn & Mã giảm giá.
 * Nhân viên phục vụ (WAITER), Lễ tân (RECEPTIONIST) và Bếp (INVENTORY_STAFF) không có quyền.
 */
export function canAccessBilling(user: User | null | undefined): boolean {
  if (!user) return false;

  const normalized = normalizeBackendRole(user.backendRole);
  if (normalized) {
    return BILLING_ALLOWED_BACKEND_ROLES.has(normalized);
  }

  return user.role === UserRole.MANAGER;
}

/**
 * Lễ tân (RECEPTIONIST) chỉ quản lý Sơ đồ bàn & Đặt bàn, không có quyền gọi API /menu-orders/orders.
 */
export function canAccessOrders(user: User | null | undefined): boolean {
  if (!user) return false;

  const normalized = normalizeBackendRole(user.backendRole);
  if (normalized) {
    return ORDERS_ALLOWED_BACKEND_ROLES.has(normalized);
  }

  return true;
}