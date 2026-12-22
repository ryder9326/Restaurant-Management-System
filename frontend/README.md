# Frontend - Restaurant Management System (Bếp Việt)

Ứng dụng giao diện quản lý nhà hàng viết bằng **React 19**, **TypeScript**, **Vite 8** và **Tailwind CSS v4**.

## Chạy độc lập

```bash
npm install
npm run dev
```

Ứng dụng chạy mặc định tại `http://localhost:3000`.

## Lệnh kiểm tra

```bash
# Kiểm tra kiểu TypeScript
npm run lint

# Build bản production
npm run build
```

## Cấu hình & Tính năng chính
- Biến môi trường `VITE_API_BASE_URL` trong `.env.local` (mặc định `http://localhost:8080/api/v1`) dùng để kết nối trực tiếp với Spring Boot Backend REST API.
- Bao gồm **10 màn hình nghiệp vụ**: Dashboard doanh thu (xuất CSV/PDF A4), Sơ đồ bàn & Đặt bàn, Gọi món POS, Điều phối bếp KDS, Thực đơn, Kho nguyên liệu, Hóa đơn & Thanh toán (VietQR / In nhiệt K80), Mã giảm giá, Nhân viên, Thùng rác, cùng **ChatbotWidget** trợ lý AI.
- Hỗ trợ đồng bộ dữ liệu tự động giữa nhiều thiết bị (`RestaurantContext`) và phân quyền giao diện theo 5 vai trò (`ROLE_MANAGER`, `ROLE_WAITER`, `ROLE_RECEPTIONIST`, `ROLE_CASHIER`, `ROLE_INVENTORY_STAFF`).