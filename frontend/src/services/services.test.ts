import test from 'node:test';
import assert from 'node:assert/strict';
import {
  authService,
  discountService,
  employeeService,
  menuService,
  orderService,
  reportService,
  tableService,
  getAccessToken,
} from './index';
import {
  DiscountStatus,
  DiscountType,
  EmployeeStatus,
  MenuCategory,
  MenuItemStatus,
  UserRole,
} from '../types';

const storage = new Map<string, string>();

Object.defineProperty(globalThis, 'window', {
  configurable: true,
  value: {
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
      clear: () => storage.clear(),
    },
  },
});

test('authService.login rejects empty or wrong credentials and succeeds on valid account', async () => {
  await assert.rejects(
    () => authService.login({ username: '', password: '' }),
    /Vui lòng nhập đầy đủ/
  );

  await assert.rejects(
    () => authService.login({ username: 'quanly', password: 'wrong' }),
    /không chính xác/
  );

  const res = await authService.login({ username: 'quanly1', password: '123456' });
  assert.equal(res.success, true);
  assert.equal(res.data.user.role, UserRole.MANAGER);
  assert.equal(res.data.tokenType, 'Bearer');

  console.log('Login token exists:', Boolean(res.data.accessToken));
  console.log('Stored token:', Boolean(getAccessToken()));
});

test('authService.login resolves all 3 primary roles', async () => {
  const accounts: [string, UserRole][] = [
    ['quanly1', UserRole.MANAGER],
    ['phucvu1', UserRole.STAFF],
    ['beptruong', UserRole.CHEF],
  ];
  for (const [username, role] of accounts) {
    const res = await authService.login({ username, password: '123456' });
    assert.equal(res.data.user.role, role);
  }
});


test('tableService, menuService, and orderService return typed DTOs', async () => {
  const tables = await tableService.getTables();
  assert.ok(tables.data.length >= 6);

  const outOfStock = await menuService.getMenuItems({
    status: MenuItemStatus.OUT_OF_STOCK,
  });
  assert.ok(outOfStock.data.length >= 1);
  assert.ok(
      outOfStock.data.every(
          (item) => item.status === MenuItemStatus.OUT_OF_STOCK
      )
  );

  const kitchen = await orderService.getKitchenOrders();
  assert.ok(kitchen.data.length >= 1);
});

test('discountService supports create, validate, and delete lifecycle', async () => {
  await authService.login({
    username: 'quanly1',
    password: '123456',
  });

  const code = `TEST${Date.now()}`;
  let created = false;

  try {
    const result = await discountService.createDiscountCode({
      code,
      amountVnd: 50_000,
      condition: 'Hóa đơn từ 350000',
      validToIso: '2027-12-31',
    });

    created = true;

    assert.equal(result.data.code, code);
    assert.equal(result.data.value, 50_000);
    assert.equal(result.data.minOrderVnd, 350_000);

    const valid = await discountService.validateDiscountCode(
        code,
        350_000
    );

    assert.equal(valid.data.valid, true);
    assert.equal(valid.data.discountAmountVnd, 50_000);

    const invalid = await discountService.validateDiscountCode(
        code,
        300_000
    );

    assert.equal(invalid.data.valid, false);
  } finally {
    if (created) {
      await discountService.deleteDiscountCode(code);
    }
  }
});



test('employeeService supports full create, update, and delete lifecycle', async () => {
  await authService.login({
    username: 'quanly1',
    password: '123456',
  });
  console.log('Current token exists:', Boolean(getAccessToken()));

  const employeeCode = `NV-${Date.now()}`;
  const email = `test-${Date.now()}@example.com`;
  let employeeId: number | undefined;

  try {
    const created = await employeeService.createEmployee({
      employeeCode,
      fullName: 'Ngô Quang Huy',
      role: UserRole.STAFF,
      positionTitle: 'Phục vụ',
      phone: '0911222333',
      email,
      shift: 'Ca sáng',
      baseSalaryVnd: 9_000_000,
      hireDate: '2026-11-20',
      status: EmployeeStatus.ACTIVE,
    });

    employeeId = created.data.id;

    assert.equal(created.data.employeeCode, employeeCode);

    const updated = await employeeService.updateEmployee(created.data.id, {
      employeeCode,
      fullName: 'Ngô Quang Huy',
      role: UserRole.CHEF,
      positionTitle: 'Phụ bếp',
      phone: '0911222333',
      email,
      shift: 'Ca chiều',
      baseSalaryVnd: 10_500_000,
      hireDate: '2026-11-20',
      status: EmployeeStatus.ON_LEAVE,
    });

    assert.equal(updated.data.role, UserRole.CHEF);
    assert.equal(updated.data.status, EmployeeStatus.ON_LEAVE);

    await employeeService.deleteEmployee(created.data.id);

    const deleted = await employeeService.getEmployeeById(created.data.id);
    assert.equal(deleted.data.status, EmployeeStatus.INACTIVE);
  } finally {
    if (employeeId !== undefined) {
      try {
        await employeeService.deleteEmployee(employeeId);
      } finally {
        await employeeService.permanentlyDeleteEmployee(employeeCode);
      }
    }
  }
});

test('menuService supports full create, update, and delete lifecycle', async () => {
  const sku = `KV-${Date.now()}`;
  let menuItemId: number | undefined;

  try {
    const created = await menuService.createMenuItem({
      sku,
      name: 'Nộm hoa chuối tai heo',
      description: 'Hoa chuối bào giòn trộn tai heo, lạc rang',
      category: MenuCategory.APPETIZER,
      priceVnd: 75_000,
      unit: 'Đĩa',
      preparationMinutes: 10,
      status: MenuItemStatus.AVAILABLE,
    });

    menuItemId = created.data.id;

    const updated = await menuService.updateMenuItem(created.data.id, {
      sku,
      name: 'Nộm hoa chuối tai heo đặc biệt',
      description: 'Hoa chuối bào giòn trộn tai heo, lạc rang',
      category: MenuCategory.APPETIZER,
      priceVnd: 82_000,
      unit: 'Đĩa',
      preparationMinutes: 10,
      status: MenuItemStatus.OUT_OF_STOCK,
    });

    assert.equal(updated.data.priceVnd, 82_000);
    assert.equal(updated.data.status, MenuItemStatus.OUT_OF_STOCK);

    await menuService.deleteMenuItem(created.data.id);

    const afterDelete = await menuService.getMenuItems();
    const deletedItem = afterDelete.data.find(
      (item) => item.id === created.data.id
    );

    assert.ok(deletedItem);
    assert.equal(deletedItem.status, MenuItemStatus.DISCONTINUED);
  } finally {
    if (menuItemId !== undefined) {
      try {
        await menuService.deleteMenuItem(menuItemId);
      } finally {
        await menuService.permanentlyDeleteMenuItem(menuItemId);
      }
    }
  }
});

test('reportService.getRevenueReport returns populated KPI and chart series', async () => {
  const res = await reportService.getRevenueReport({ preset: 'LAST_7_DAYS' });
  assert.equal(res.success, true);
  assert.equal(res.data.dailySeries.length, 7);
  assert.ok(res.data.totalRevenueVnd > 0);
  assert.ok(res.data.categoryShares.length === 4);
});