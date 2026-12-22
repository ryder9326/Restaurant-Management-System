import { useEffect, useMemo, useState } from 'react';
import { LoginScreen } from './components/auth/LoginScreen';
import { AppLayout } from './components/layout/AppLayout';
import { RestaurantProvider } from './context/RestaurantContext';
import {
  CustomersPage,
  DashboardPage,
  DiscountsPage,
  EmployeesPage,
  InventoryPage,
  InvoicesPage,
  KitchenPage,
  MenuPage,
  OrdersPage,
  TablesPage,
  TrashPage,
} from './pages';
import { AUTH_EXPIRED_EVENT, authService } from './services';
import { LoginResponse, PageKey, User } from './types';
import {
  canUserAccessPage,
  getDefaultPageForUser,
  getMenuItemsForUser,
  getNavItemByKey,
} from './utils';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [activePage, setActivePage] = useState<PageKey>('dashboard');
  const [restoringSession, setRestoringSession] = useState(true);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    authService
      .getCurrentSession()
      .then((res) => {
        if (!active) return;
        const sessionUser = res.data?.user ?? null;
        if (sessionUser) {
          setUser(sessionUser);
          setActivePage(getDefaultPageForUser(sessionUser));
        }
      })
      .finally(() => {
        if (active) setRestoringSession(false);
      });

    const handleAuthExpired = () => {
      if (!active) return;
      setUser(null);
      setSessionNotice(
        'Phiên đăng nhập đã hết hạn hoặc máy chủ vừa khởi động lại. Vui lòng đăng nhập lại.'
      );
    };

    window.addEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);

    return () => {
      active = false;
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    };
  }, []);

  const roleMenuItems = useMemo(
    () => (user ? getMenuItemsForUser(user) : []),
    [user]
  );

  function handleLoginSuccess(session: LoginResponse) {
    setSessionNotice(null);
    setUser(session.user);
    setActivePage(getDefaultPageForUser(session.user));
  }

  async function handleLogout() {
    setSessionNotice(null);
    await authService.logout();
    setUser(null);
  }

  function handleSelectPage(nextPage: PageKey) {
    if (!user) return;
    if (canUserAccessPage(user, nextPage)) {
      setActivePage(nextPage);
    }
  }

  if (restoringSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F6F4]">
        <p className="text-sm text-[#5E5850]">Đang khởi tạo phiên làm việc...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        onLoginSuccess={handleLoginSuccess}
        sessionNotice={sessionNotice}
      />
    );
  }

  const safeActivePage = canUserAccessPage(user, activePage)
    ? activePage
    : getDefaultPageForUser(user);

  const activeNavItem = getNavItemByKey(safeActivePage);

  function renderPageContent(page: PageKey) {
    switch (page) {
      case 'dashboard':
        return <DashboardPage />;
      case 'tables':
        return <TablesPage />;
      case 'customers':
        return <CustomersPage />;
      case 'orders':
        return <OrdersPage />;
      case 'kitchen':
        return <KitchenPage />;
      case 'menu':
        return <MenuPage />;
      case 'inventory':
        return <InventoryPage />;
      case 'invoices':
        return <InvoicesPage />;
      case 'discounts':
        return <DiscountsPage />;
      case 'employees':
        return <EmployeesPage />;
      case 'trash':
        return <TrashPage />;
    }
  }

  return (
    <RestaurantProvider currentUser={user} onNavigate={handleSelectPage}>
      <AppLayout
        user={user}
        menuItems={roleMenuItems}
        activePage={safeActivePage}
        activeNavItem={activeNavItem}
        onSelectPage={handleSelectPage}
        onLogout={handleLogout}
      >
        {renderPageContent(safeActivePage)}
      </AppLayout>
    </RestaurantProvider>
  );
}
