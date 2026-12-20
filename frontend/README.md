# Frontend - Restaurant Management System (Bếp Việt)

Ứng dụng giao diện quản lý nhà hàng viết bằng **React 19**, **TypeScript**, **Vite** và **Tailwind CSS v4**.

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

# Chạy toàn bộ unit & workflow tests
npx tsx --test src/utils/*.test.ts src/services/services.test.ts

# Build bản production
npm run build
```

## Ghi chú
- Biến `VITE_API_BASE_URL` trong `.env.local` (mặc định `http://localhost:8080/api/v1`) dùng cho bước tích hợp REST API với Spring Boot Backend.
- Hiện tại các module trong `src/services/*` đang chạy mock service trong bộ nhớ (`src/mocks/*`) để vận hành đầy đủ 8 màn hình nghiệp vụ và 3 vai trò demo (`quanly`, `nhanvien`, `bep` / mật khẩu `123456`).
