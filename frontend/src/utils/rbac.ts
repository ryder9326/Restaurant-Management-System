import { NavItemConfig, PageKey, User, UserRole } from '../types';
import {
  canAccessBilling,
  canAccessMenuPage,
  canAccessOrders,
  canAccessTables,
  canManageReservations,
} from './permissions';

export const NAVIGATION_ITEMS: NavItemConfig[] = [
  {
    key: 'dashboard',
    label: 'Thống kê doanh thu',
    shortDescription: 'Báo cáo doanh thu, tỉ trọng danh mục món và xuất báo cáo CSV / PDF.',
    section: 'Vận hành',
    allowedRoles: [UserRole.MANAGER],
  },
  {
    key: 'tables',
    label: 'Sơ đồ bàn',
    shortDescription: 'Theo dõi trạng thái bàn trống, đang phục vụ và lịch đặt bàn theo khu vực.',
    section: 'Vận hành',
    allowedRoles: [UserRole.MANAGER, UserRole.STAFF],
  },

  {
    key: 'orders',
    label: 'Đơn gọi món',
    shortDescription: 'Tạo đơn gọi món tại bàn, thêm ghi chú bếp và theo dõi tiến độ phục vụ.',
    section: 'Vận hành',
    allowedRoles: [UserRole.MANAGER, UserRole.STAFF],
  },
  {
    key: 'kitchen',
    label: 'Điều phối bếp',
    shortDescription: 'Hàng đợi chế biến theo thời gian thực dành cho khu vực bếp.',
    section: 'Vận hành',
    allowedRoles: [UserRole.MANAGER, UserRole.CHEF],
  },
  {
    key: 'invoices',
    label: 'Hóa đơn & Thanh toán',
    shortDescription: 'Tính tiền, áp dụng mã giảm giá, VAT và ghi nhận phương thức thanh toán.',
    section: 'Vận hành',
    allowedRoles: [UserRole.MANAGER, UserRole.STAFF],
  },
  {
    key: 'customers',
    label: 'Khách hàng',
    shortDescription: 'Quản lý hồ sơ khách hàng, số điện thoại, ghi chú và lịch sử chi tiêu.',
    section: 'Quản trị',
    allowedRoles: [UserRole.MANAGER, UserRole.STAFF],
  },
  {
    key: 'menu',
    label: 'Thực đơn',
    shortDescription: 'Quản lý danh mục món ăn, đơn giá VNĐ và trạng thái còn món / tạm hết.',
    section: 'Quản trị',
    allowedRoles: [UserRole.MANAGER, UserRole.STAFF, UserRole.CHEF],
  },
  {
    key: 'inventory',
    label: 'Kho nguyên liệu',
    shortDescription: 'Kiểm soát tồn kho, hạn sử dụng, nhập kho và nhà cung cấp nguyên liệu.',
    section: 'Quản trị',
    allowedRoles: [UserRole.MANAGER, UserRole.CHEF],
  },

  {
    key: 'discounts',
    label: 'Mã giảm giá',
    shortDescription: 'Thiết lập và kiểm tra hiệu lực các chương trình khuyến mãi nhà hàng.',
    section: 'Quản trị',
    allowedRoles: [UserRole.MANAGER, UserRole.STAFF],
  },
  {
    key: 'employees',
    label: 'Nhân viên',
    shortDescription: 'Quản lý danh sách nhân viên, phân quyền vai trò và trạng thái hoạt động.',
    section: 'Quản trị',
    allowedRoles: [UserRole.MANAGER],
  },
  {
    key: 'trash',
    label: 'Thùng rác',
    shortDescription: 'Quản lý món ăn ngừng bán và nhân viên đã nghỉ việc để khôi phục hoặc xóa vĩnh viễn.',
    section: 'Quản trị',
    allowedRoles: [UserRole.MANAGER],
  },
];

const BILLING_PAGES: ReadonlySet<PageKey> = new Set(['invoices', 'discounts']);

export function getMenuItemsForRole(role: UserRole): NavItemConfig[] {
  return NAVIGATION_ITEMS.filter((item) => item.allowedRoles.includes(role));
}

export function canAccessPage(role: UserRole, pageKey: PageKey): boolean {
  const item = NAVIGATION_ITEMS.find((entry) => entry.key === pageKey);
  return Boolean(item && item.allowedRoles.includes(role));
}

export function canUserAccessPage(user: User, pageKey: PageKey): boolean {
  if (BILLING_PAGES.has(pageKey)) {
    return canAccessBilling(user);
  }
  if (pageKey === 'tables') {
    return canAccessTables(user);
  }
  if (pageKey === 'customers') {
    return canManageReservations(user);
  }
  if (pageKey === 'orders') {
    return canAccessOrders(user);
  }
  if (pageKey === 'menu') {
    return canAccessMenuPage(user);
  }
  return canAccessPage(user.role, pageKey);
}

export function getMenuItemsForUser(user: User): NavItemConfig[] {
  return NAVIGATION_ITEMS.filter((item) => canUserAccessPage(user, item.key));
}

export function getDefaultPageForRole(role: UserRole): PageKey {
  switch (role) {
    case UserRole.MANAGER:
      return 'dashboard';
    case UserRole.STAFF:
      return 'tables';
    case UserRole.CHEF:
      return 'kitchen';
  }
}

export function getDefaultPageForUser(user: User): PageKey {
  const normalized = user.backendRole
    ?.trim()
    .toUpperCase()
    .replace(/^ROLE_/, '');
  if (normalized === 'CASHIER') return 'invoices';
  if (normalized === 'INVENTORY_STAFF') return 'kitchen';
  if (normalized === 'RECEPTIONIST' || normalized === 'WAITER') return 'tables';
  if (normalized === 'ADMIN' || normalized === 'MANAGER') return 'dashboard';
  return getDefaultPageForRole(user.role);
}

export function getNavItemByKey(pageKey: PageKey): NavItemConfig {
  const found = NAVIGATION_ITEMS.find((entry) => entry.key === pageKey);
  return found ?? NAVIGATION_ITEMS[0];
}