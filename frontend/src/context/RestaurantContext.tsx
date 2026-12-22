import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  discountService,
  invoiceService,
  menuService,
  orderService,
  tableService,
} from '../services';
import {
  CheckoutInvoiceRequest,
  CreateOrderRequest,
  DiningTable,
  DiscountCode,
  Invoice,
  MenuItem,
  MenuItemStatus,
  Order,
  OrderItemStatus,
  OrderStatus,
  PageKey,
  UpdateOrderItemChange,
  UpdateTableDetailsRequest,
  User,
} from '../types';
import {
  canAccessBilling,
  canAccessOrders,
  canAccessReservationDetails,
  canReadOrderQueue,
  DiscountValidationResult,
} from '../utils';

interface RestaurantContextValue {
  currentUser: User;
  tables: DiningTable[];
  menuItems: MenuItem[];
  orders: Order[];
  invoices: Invoice[];
  discountCodes: DiscountCode[];
  loading: boolean;
  syncing: boolean;
  lastSyncedAt: Date | null;
  error: string | null;
  selectedPosTableId: number | null;
  setSelectedPosTableId: (tableId: number | null) => void;
  selectedBillingTableId: number | null;
  setSelectedBillingTableId: (tableId: number | null) => void;
  refreshAll: (options?: { silent?: boolean }) => Promise<void>;
  refreshOrders: () => Promise<void>;
  refreshMenu: () => Promise<void>;
  updateTable: (
    tableId: number,
    payload: UpdateTableDetailsRequest
  ) => Promise<{ table: DiningTable; message: string }>;
  submitOrder: (
    payload: CreateOrderRequest
  ) => Promise<{ order: Order; message: string }>;
  updateOrderItems: (
    orderId: number,
    changes: UpdateOrderItemChange[]
  ) => Promise<{ order: Order; message: string }>;
  acceptKitchenOrder: (
    orderId: number
  ) => Promise<{ order: Order; message: string }>;
  updateOrderItemStatus: (
    orderId: number,
    orderItemId: number,
    nextStatus: OrderItemStatus
  ) => Promise<{ order: Order; message: string }>;
  completeKitchenOrder: (
    orderId: number
  ) => Promise<{ order: Order; message: string }>;
  updateMenuItemStatus: (
    menuItemId: number,
    status: MenuItemStatus
  ) => Promise<{ menuItem: MenuItem; message: string }>;
  validateDiscount: (
    code: string,
    subtotalVnd: number
  ) => Promise<DiscountValidationResult>;
  checkoutOrder: (
    payload: CheckoutInvoiceRequest
  ) => Promise<{ invoice: Invoice; message: string }>;
  goToPosForTable: (tableId: number) => void;
  goToBillingForTable: (tableId: number) => void;
  navigateTo: (page: PageKey) => void;
}

const RestaurantContext = createContext<RestaurantContextValue | null>(null);

interface RestaurantProviderProps {
  currentUser: User;
  onNavigate: (page: PageKey) => void;
  children: ReactNode;
}

export function RestaurantProvider({
  currentUser,
  onNavigate,
  children,
}: RestaurantProviderProps) {
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [discountCodes, setDiscountCodes] = useState<DiscountCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isSyncInFlightRef = useRef(false);

  const [selectedPosTableId, setSelectedPosTableId] = useState<number | null>(
    null
  );
  const [selectedBillingTableId, setSelectedBillingTableId] = useState<
    number | null
  >(null);

  const allowBilling = canAccessBilling(currentUser);
  const allowOrders = canAccessOrders(currentUser);
  const allowOrderQueue = canReadOrderQueue(currentUser);
  const allowReservationDetails = canAccessReservationDetails(currentUser);

  const refreshAll = useCallback(
    async (options?: { silent?: boolean }) => {
      const silent = options?.silent ?? false;
      if (isSyncInFlightRef.current) return;
      isSyncInFlightRef.current = true;
      setSyncing(true);
      if (!silent) {
        setError(null);
      }

      const emptyRes = <T,>(data: T) =>
        Promise.resolve({
          success: true,
          message: '',
          data,
          timestamp: new Date().toISOString(),
        });

      try {
        const [tablesRes, menuRes, ordersRes, invoicesRes, discountsRes] =
          await Promise.allSettled([
            tableService.getTables({ includeBookings: allowReservationDetails }),
            menuService.getMenuItems(),
            allowOrderQueue
              ? orderService.getOrders()
              : emptyRes<Order[]>([]),
            allowBilling
              ? invoiceService.getInvoices()
              : emptyRes<Invoice[]>([]),
            allowBilling
              ? discountService.getDiscountCodes()
              : emptyRes<DiscountCode[]>([]),
          ]);

        if (tablesRes.status === 'fulfilled') setTables(tablesRes.value.data);
        if (menuRes.status === 'fulfilled') setMenuItems(menuRes.value.data);
        if (allowOrderQueue) {
          if (ordersRes.status === 'fulfilled') setOrders(ordersRes.value.data);
        } else {
          setOrders([]);
        }

        if (allowBilling) {
          if (invoicesRes.status === 'fulfilled') {
            setInvoices(invoicesRes.value.data);
          }
          if (discountsRes.status === 'fulfilled') {
            setDiscountCodes(discountsRes.value.data);
          }
        } else {
          setInvoices([]);
          setDiscountCodes([]);
        }

        const coreResults = allowOrderQueue
          ? [tablesRes, menuRes, ordersRes]
          : [tablesRes, menuRes];
        const failedCoreResult = coreResults.find(
          (result): result is PromiseRejectedResult =>
            result.status === 'rejected'
        );

        const coreAllOk =
          tablesRes.status === 'fulfilled' &&
          menuRes.status === 'fulfilled' &&
          (!allowOrderQueue || ordersRes.status === 'fulfilled');

        if (coreAllOk) {
          setLastSyncedAt(new Date());
          setError(null);
        } else if (failedCoreResult && !silent) {
          const firstReason = failedCoreResult.reason;
          setError(
            firstReason instanceof Error
              ? firstReason.message
              : 'Không thể đồng bộ đầy đủ dữ liệu vận hành nhà hàng.'
          );
        }
      } finally {
        isSyncInFlightRef.current = false;
        setSyncing(false);
        setLoading(false);
      }
    },
    [allowBilling, allowOrderQueue, allowReservationDetails]
  );

  const refreshOrders = useCallback(async () => {
    try {
      const ordersRes = await orderService.getOrders();
      setOrders(ordersRes.data);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Không thể đồng bộ hàng đợi gọi món.'
      );
    }
  }, []);

  const refreshMenu = useCallback(async () => {
    try {
      const menuRes = await menuService.getMenuItems();
      setMenuItems(menuRes.data);
    } catch {
      // Giữ trạng thái hiện tại nếu lỗi tạm thời
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    void refreshAll();
  }, [refreshAll, currentUser.id, currentUser.role, currentUser.backendRole]);

  // Đồng bộ dữ liệu tự động giữa các máy/tab khi tab đang hiển thị
  useEffect(() => {
    const syncIntervalMs = Math.max(
      2000,
      Number(import.meta.env.VITE_SYNC_INTERVAL_MS || 5000)
    );

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshAll({ silent: true });
      }
    }, syncIntervalMs);

    const handleFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void refreshAll({ silent: true });
      }
    };

    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
    };
  }, [refreshAll]);

  const updateTable = useCallback(
    async (tableId: number, payload: UpdateTableDetailsRequest) => {
      const res = await tableService.updateTableDetails(tableId, payload);
      setTables((prev) =>
        prev.map((item) => (item.id === tableId ? res.data : item))
      );
      return { table: res.data, message: res.message };
    },
    []
  );

  const submitOrder = useCallback(async (payload: CreateOrderRequest) => {
    const res = await orderService.createOrder(payload);
    // Đồng bộ lại cả danh sách đơn hàng và sơ đồ bàn sau khi tạo/cập nhật phiếu
    const [tablesRes, ordersRes] = await Promise.allSettled([
      tableService.getTables({ includeBookings: allowReservationDetails }),
      orderService.getOrders(),
    ]);
    if (tablesRes.status === 'fulfilled') setTables(tablesRes.value.data);
    if (ordersRes.status === 'fulfilled') setOrders(ordersRes.value.data);
    return { order: res.data, message: res.message };
  }, [allowReservationDetails]);

  const updateOrderItems = useCallback(
    async (orderId: number, changes: UpdateOrderItemChange[]) => {
      const res = await orderService.updateOrderItems(orderId, changes);
      setOrders((prev) =>
        prev.map((order) => (order.id === orderId ? res.data : order))
      );
      return { order: res.data, message: res.message };
    },
    []
  );

  const acceptKitchenOrder = useCallback(async (orderId: number) => {
    const res = await orderService.acceptKitchenOrder(orderId);
    setOrders((prev) =>
      prev.map((order) => (order.id === orderId ? res.data : order))
    );
    return { order: res.data, message: res.message };
  }, []);

  const updateOrderItemStatus = useCallback(
    async (
      orderId: number,
      orderItemId: number,
      nextStatus: OrderItemStatus
    ) => {
      const res = await orderService.updateOrderItemStatus(
        orderId,
        orderItemId,
        nextStatus
      );
      setOrders((prev) =>
        prev.map((order) => (order.id === orderId ? res.data : order))
      );
      return { order: res.data, message: res.message };
    },
    []
  );

  const completeKitchenOrder = useCallback(async (orderId: number) => {
    const res = await orderService.updateOrderStatus(
      orderId,
      OrderStatus.COMPLETED
    );
    setOrders((prev) =>
      prev.map((order) => (order.id === orderId ? res.data : order))
    );
    return { order: res.data, message: res.message };
  }, []);

  const updateMenuItemStatus = useCallback(
    async (menuItemId: number, status: MenuItemStatus) => {
      const res = await menuService.updateMenuItemStatus(menuItemId, status);
      setMenuItems((prev) =>
        prev.map((item) => (item.id === menuItemId ? res.data : item))
      );
      return { menuItem: res.data, message: res.message };
    },
    []
  );

  const validateDiscount = useCallback(
    async (code: string, subtotalVnd: number) => {
      const res = await discountService.validateDiscountCode(code, subtotalVnd);
      return res.data;
    },
    []
  );

  const checkoutOrder = useCallback(
    async (payload: CheckoutInvoiceRequest) => {
      if (!allowBilling) {
        throw new Error('Tài khoản của bạn không có quyền thanh toán hóa đơn.');
      }
      const res = await invoiceService.checkoutOrder(payload);
      // Đồng bộ lại bàn (tự động chuyển về AVAILABLE), đơn hàng (SERVED) và hóa đơn (PAID)
      const [tablesRes, ordersRes, invoicesRes] = await Promise.allSettled([
        tableService.getTables({ includeBookings: allowReservationDetails }),
        orderService.getOrders(),
        invoiceService.getInvoices(),
      ]);
      if (tablesRes.status === 'fulfilled') setTables(tablesRes.value.data);
      if (ordersRes.status === 'fulfilled') setOrders(ordersRes.value.data);
      if (invoicesRes.status === 'fulfilled') setInvoices(invoicesRes.value.data);
      return { invoice: res.data, message: res.message };
    },
    [allowBilling, allowReservationDetails]
  );

  const goToPosForTable = useCallback(
    (tableId: number) => {
      if (!allowOrders) return;
      setSelectedPosTableId(tableId);
      onNavigate('orders');
    },
    [allowOrders, onNavigate]
  );

  const goToBillingForTable = useCallback(
    (tableId: number) => {
      if (!allowBilling) return;
      setSelectedBillingTableId(tableId);
      onNavigate('invoices');
    },
    [allowBilling, onNavigate]
  );

  return (
    <RestaurantContext.Provider
      value={{
        currentUser,
        tables,
        menuItems,
        orders,
        invoices,
        discountCodes,
        loading,
        syncing,
        lastSyncedAt,
        error,
        selectedPosTableId,
        setSelectedPosTableId,
        selectedBillingTableId,
        setSelectedBillingTableId,
        refreshAll,
        refreshOrders,
        refreshMenu,
        updateTable,
        submitOrder,
        updateOrderItems,
        acceptKitchenOrder,
        updateOrderItemStatus,
        completeKitchenOrder,
        updateMenuItemStatus,
        validateDiscount,
        checkoutOrder,
        goToPosForTable,
        goToBillingForTable,
        navigateTo: onNavigate,
      }}
    >
      {children}
    </RestaurantContext.Provider>
  );
}

export function useRestaurant(): RestaurantContextValue {
  const ctx = useContext(RestaurantContext);
  if (!ctx) {
    throw new Error('useRestaurant phải được sử dụng bên trong RestaurantProvider.');
  }
  return ctx;
}

export function useOptionalRestaurant(): RestaurantContextValue | null {
  return useContext(RestaurantContext);
}
