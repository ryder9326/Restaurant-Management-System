import test from 'node:test';
import assert from 'node:assert/strict';
import { UserRole } from '../types';
import {
  canAccessPage,
  canUserAccessPage,
  getDefaultPageForRole,
  getDefaultPageForUser,
  getMenuItemsForRole,
  getMenuItemsForUser,
} from './rbac';

test('MANAGER receives full 11-item navigation menu and defaults to dashboard', () => {
  const items = getMenuItemsForRole(UserRole.MANAGER);
  assert.equal(items.length, 11);
  assert.equal(getDefaultPageForRole(UserRole.MANAGER), 'dashboard');
  assert.equal(canAccessPage(UserRole.MANAGER, 'employees'), true);
  assert.equal(canAccessPage(UserRole.MANAGER, 'customers'), true);
  assert.equal(canAccessPage(UserRole.MANAGER, 'inventory'), true);
  assert.equal(canAccessPage(UserRole.MANAGER, 'kitchen'), true);
});

test('STAFF receives 6 operational/billing items and cannot access manager or kitchen views', () => {
  const items = getMenuItemsForRole(UserRole.STAFF);
  const keys = items.map((item) => item.key);
  assert.deepEqual(keys, ['tables', 'customers', 'orders', 'menu', 'invoices', 'discounts']);
  assert.equal(getDefaultPageForRole(UserRole.STAFF), 'tables');
  assert.equal(canAccessPage(UserRole.STAFF, 'employees'), false);
  assert.equal(canAccessPage(UserRole.STAFF, 'dashboard'), false);
  assert.equal(canAccessPage(UserRole.STAFF, 'kitchen'), false);
});

test('CHEF receives kitchen, menu, and inventory items and defaults to kitchen', () => {
  const items = getMenuItemsForRole(UserRole.CHEF);
  const keys = items.map((item) => item.key);
  assert.deepEqual(keys, ['kitchen', 'menu', 'inventory']);
  assert.equal(getDefaultPageForRole(UserRole.CHEF), 'kitchen');
  assert.equal(canAccessPage(UserRole.CHEF, 'invoices'), false);
  assert.equal(canAccessPage(UserRole.CHEF, 'tables'), false);
});

test('RECEPTIONIST only accesses tables and customers and defaults to tables', () => {
  const receptionist = {
    id: 2,
    username: 'letan1',
    fullName: 'Lễ tân 1',
    email: 'letan1@bepviet.vn',
    phone: '0900000002',
    role: UserRole.STAFF,
    backendRole: 'ROLE_RECEPTIONIST',
    active: true,
  };
  const keys = getMenuItemsForUser(receptionist).map((item) => item.key);
  assert.deepEqual(keys, ['tables', 'customers']);
  assert.equal(getDefaultPageForUser(receptionist), 'tables');
  assert.equal(canUserAccessPage(receptionist, 'orders'), false);
  assert.equal(canUserAccessPage(receptionist, 'menu'), false);
  assert.equal(canUserAccessPage(receptionist, 'invoices'), false);
});

test('WAITER accesses tables, orders, and read-only menu; CASHIER accesses only invoices and discounts', () => {
  const waiter = {
    id: 3,
    username: 'phucvu1',
    fullName: 'Phục vụ 1',
    email: 'phucvu1@bepviet.vn',
    phone: '0900000003',
    role: UserRole.STAFF,
    backendRole: 'ROLE_WAITER',
    active: true,
  };
  const cashier = {
    id: 4,
    username: 'thungan1',
    fullName: 'Thu ngân 1',
    email: 'thungan1@bepviet.vn',
    phone: '0900000004',
    role: UserRole.STAFF,
    backendRole: 'ROLE_CASHIER',
    active: true,
  };
  assert.deepEqual(
    getMenuItemsForUser(waiter).map((item) => item.key),
    ['tables', 'orders', 'menu']
  );
  assert.equal(getDefaultPageForUser(waiter), 'tables');
  assert.equal(canUserAccessPage(waiter, 'customers'), false);
  assert.equal(canUserAccessPage(waiter, 'invoices'), false);

  assert.deepEqual(
    getMenuItemsForUser(cashier).map((item) => item.key),
    ['invoices', 'discounts']
  );
  assert.equal(getDefaultPageForUser(cashier), 'invoices');
  assert.equal(canUserAccessPage(cashier, 'tables'), false);
  assert.equal(canUserAccessPage(cashier, 'orders'), false);
  assert.equal(canUserAccessPage(cashier, 'customers'), false);
  assert.equal(canUserAccessPage(cashier, 'menu'), false);
});
