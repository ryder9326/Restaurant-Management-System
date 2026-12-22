import { User, UserRole } from '../types';

const BILLING_ALLOWED_BACKEND_ROLES = new Set([
  'ADMIN',
  'MANAGER',
  'CASHIER',
]);

const TABLES_ALLOWED_BACKEND_ROLES = new Set([
  'ADMIN',
  'MANAGER',
  'RECEPTIONIST',
  'WAITER',
]);

const RESERVATION_MANAGE_BACKEND_ROLES = new Set([
  'ADMIN',
  'MANAGER',
  'RECEPTIONIST',
]);

const ORDERS_ALLOWED_BACKEND_ROLES = new Set([
  'ADMIN',
  'MANAGER',
  'WAITER',
]);

const ORDER_QUEUE_READ_BACKEND_ROLES = new Set([
  'ADMIN',
  'MANAGER',
  'WAITER',
  'CASHIER',
  'INVENTORY_STAFF',
]);

const MENU_PAGE_ALLOWED_BACKEND_ROLES = new Set([
  'ADMIN',
  'MANAGER',
  'WAITER',
  'INVENTORY_STAFF',
]);

const RESERVATION_DETAILS_ALLOWED_BACKEND_ROLES = new Set([
  'ADMIN',
  'MANAGER',
  'RECEPTIONIST',
  'WAITER',
]);

function normalizeBackendRole(user: User | null | undefined): string | null {
  if (!user?.backendRole) return null;
  return user.backendRole.trim().toUpperCase().replace(/^ROLE_/, '');
}

/**
 * Chỉ Quản trị viên, Quản lý và Thu ngân được truy cập Hóa đơn & Mã giảm giá.
 */
export function canAccessBilling(user: User | null | undefined): boolean {
  if (!user) return false;
  const normalized = normalizeBackendRole(user);
  if (normalized) return BILLING_ALLOWED_BACKEND_ROLES.has(normalized);
  return user.role === UserRole.MANAGER;
}

/**
 * Tab Sơ đồ bàn: Quản lý, Lễ tân và Phục vụ (Thu ngân và Bếp không cần tab này).
 */
export function canAccessTables(user: User | null | undefined): boolean {
  if (!user) return false;
  const normalized = normalizeBackendRole(user);
  if (normalized) return TABLES_ALLOWED_BACKEND_ROLES.has(normalized);
  return user.role !== UserRole.CHEF;
}

/**
 * Tab Khách hàng và các thao tác đặt/hủy/nhận/trả bàn: Quản lý & Lễ tân.
 */
export function canManageReservations(user: User | null | undefined): boolean {
  if (!user) return false;
  const normalized = normalizeBackendRole(user);
  if (normalized) return RESERVATION_MANAGE_BACKEND_ROLES.has(normalized);
  return user.role === UserRole.MANAGER;
}

/**
 * Tab Đơn gọi món POS (tạo/sửa số lượng món): chỉ Quản lý & Phục vụ.
 */
export function canAccessOrders(user: User | null | undefined): boolean {
  if (!user) return false;
  const normalized = normalizeBackendRole(user);
  if (normalized) return ORDERS_ALLOWED_BACKEND_ROLES.has(normalized);
  return user.role !== UserRole.CHEF;
}

/**
 * Quyền đọc GET /menu-orders/orders (bao gồm cả Thu ngân để thanh toán và Bếp cho KDS).
 */
export function canReadOrderQueue(user: User | null | undefined): boolean {
  if (!user) return false;
  const normalized = normalizeBackendRole(user);
  if (normalized) return ORDER_QUEUE_READ_BACKEND_ROLES.has(normalized);
  return true;
}

/**
 * Tab Thực đơn: Quản lý (toàn quyền), Bếp (bật/tắt còn hàng/hết món), Phục vụ (chỉ xem).
 */
export function canAccessMenuPage(user: User | null | undefined): boolean {
  if (!user) return false;
  const normalized = normalizeBackendRole(user);
  if (normalized) return MENU_PAGE_ALLOWED_BACKEND_ROLES.has(normalized);
  return true;
}

/**
 * Chỉ Quản lý, Lễ tân và Phục vụ được đọc GET /reservations/bookings/details.
 */
export function canAccessReservationDetails(user: User | null | undefined): boolean {
  if (!user) return false;
  const normalized = normalizeBackendRole(user);
  if (normalized) return RESERVATION_DETAILS_ALLOWED_BACKEND_ROLES.has(normalized);
  return user.role !== UserRole.CHEF;
}