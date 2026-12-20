# Restaurant Management System (Bếp Việt)

Hệ thống quản lý vận hành nhà hàng Full-Stack (**Đặt bàn · Gọi món POS · Điều phối Bếp KDS · Thực đơn · Hóa đơn & Thanh toán VietQR · Mã giảm giá · Nhân sự & Kho**), được phát triển theo kiến trúc tách biệt Frontend SPA và Backend REST API.

- **Repository**: [https://github.com/ryder9326/Restaurant-Management-System](https://github.com/ryder9326/Restaurant-Management-System)
- **Nhánh hiện tại**: `version-2` (bản nâng cấp & chuẩn hóa DB/BE/FE, bổ sung bộ test tự động và quy trình cài đặt nhanh 2 bước)

---

## 1. Công nghệ sử dụng

| Lớp | Công nghệ chính |
|---|---|
| **Backend** | Java 21, Spring Boot 3.5.7, Spring Data JPA (Hibernate), Spring Security + JWT (`jjwt`), Flyway, OpenAPI / Swagger |
| **Database** | MySQL 8.4 (`quanlynhahang`, 24 bảng quan hệ, charset `utf8mb4_unicode_ci`) |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Recharts, Lucide Icons |

---

## 2. Cấu trúc dự án

```text
Restaurant-Management-System/
├── backend/                     # Spring Boot REST API (cổng 8080, context-path /api/v1)
│   ├── mvnw, mvnw.cmd, .mvn/    # Maven Wrapper (không cần cài sẵn Maven toàn cục)
│   └── src/
│       ├── main/java/restaurant/
│       │   ├── common/          # Security, JWT, CORS, JPA Auditing, GlobalExceptionHandler
│       │   └── modules/         # auth, reservation, menuorder, billing, hr, inventory
│       ├── main/resources/
│       │   └── db/migration/    # V1__initialize_quanlynhahang.sql (Flyway)
│       └── test/java/           # 39 unit & Web/Security integration tests
├── frontend/                    # React + Vite SPA (cổng 3000)
│   └── src/
│       ├── components/          # UI dùng chung, VietQR, hóa đơn K80, KDS card, modal
│       ├── context/             # RestaurantContext (quản lý trạng thái vận hành)
│       ├── pages/               # 8 màn hình nghiệp vụ theo phân quyền RBAC
│       ├── services/            # Tầng gọi dữ liệu (hiện chạy mock in-memory) & tests
│       └── utils/               # RBAC, tính tiền/VAT/giảm giá, FIFO bếp, thống kê CSV
├── database/                    # Script SQL gốc (schema.sql, seed.sql)
├── docker-compose.yml           # MySQL 8.4 container (tự tạo DB quanlynhahang)
├── setup.ps1 / setup.sh         # Script cài đặt nhanh sau khi clone/pull
├── dev.ps1 / dev.sh             # Script khởi chạy đồng thời DB + Backend + Frontend
└── .env.example                 # Biến môi trường mẫu
```

---

## 3. Khởi chạy nhanh sau khi pull code (2 bước)

### Yêu cầu tối thiểu
- **JDK 21** (Maven đã được tích hợp sẵn qua `backend/mvnw` / `backend/mvnw.cmd`)
- **Node.js 20+** (kèm `npm`)
- **Docker Desktop** *(khuyên dùng để tự bật MySQL 8)* **hoặc** MySQL 8 cài sẵn cục bộ (`root` / mật khẩu mặc định `123456`)

### Bước 1: Clone & Cài đặt (chỉ chạy 1 lần)
```bash
git clone https://github.com/ryder9326/Restaurant-Management-System.git
cd Restaurant-Management-System
git checkout version-2
```

Trên **Windows (PowerShell)**:
```powershell
.\setup.ps1
```

Trên **macOS / Linux**:
```bash
chmod +x setup.sh dev.sh
./setup.sh
```

Script `setup` tự động:
1. Tạo `.env` (từ `.env.example`) và `frontend/.env.local` (từ `frontend/.env.example`) nếu chưa có.
2. Cài đặt dependencies Frontend (`npm install`).
3. Tải dependencies và biên dịch sẵn Backend qua Maven Wrapper.
4. Khởi động MySQL container (`restaurant-mysql`) nếu Docker đang mở; nếu dùng MySQL cài sẵn, Spring Boot sẽ tự tạo database `quanlynhahang` (`createDatabaseIfNotExist=true`) và Flyway tự chạy `V1__initialize_quanlynhahang.sql`.

### Bước 2: Khởi chạy toàn bộ hệ thống
Trên **Windows (PowerShell)**:
```powershell
.\dev.ps1
```

Trên **macOS / Linux**:
```bash
./dev.sh
```

> **Chạy riêng giao diện Frontend?**
> ```powershell
> .\dev.ps1 -FrontendOnly   # hoặc ./dev.sh --frontend-only
> ```

### Dùng chung Database Online (đồng bộ giữa nhiều máy)
Để mọi máy cùng kết nối vào **1 cơ sở dữ liệu MySQL Online duy nhất** (ví dụ **Aiven Free MySQL**, **TiDB Cloud Serverless**, **Railway**, **Google Cloud SQL**) và tự động đồng bộ giao diện:
1. Copy `.env.online.example` thành `.env` ở thư mục gốc.
2. Điền thông tin kết nối của Cloud MySQL vào `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` (Flyway sẽ tự động tạo đủ 24 bảng và dữ liệu mẫu ở lần chạy đầu tiên).
3. Chạy `.\dev.ps1` (hoặc `./dev.sh`): script tự nhận diện `DB_URL` từ xa, **bỏ qua Docker MySQL cục bộ** và tự kích hoạt Spring profile `online` (tối ưu HikariCP keepalive/pool cho Cloud DB).
4. Giao diện Frontend tự động đồng bộ ngầm mỗi **5 giây** (khi tab đang mở, cấu hình qua `VITE_SYNC_INTERVAL_MS`) và đồng bộ ngay lập tức khi quay lại tab hoặc nhấn nút trạng thái **Đồng bộ** trên thanh `TopBar`.

---

## 4. Địa chỉ truy cập & Tài khoản mẫu

| Dịch vụ | URL mặc định |
|---|---|
| **Frontend (Bếp Việt)** | `http://localhost:3000` |
| **Backend REST API** | `http://localhost:8080/api/v1` |
| **Swagger UI (OpenAPI)** | `http://localhost:8080/api/v1/swagger-ui.html` |

### Tài khoản Backend trong DB mẫu (mật khẩu chung: `123456`)
| Tài khoản | Vai trò Spring Security | Chức vụ |
|---|---|---|
| `quanly1`, `quanly2` | `ROLE_MANAGER` | Quản lý |
| `phucvu1`, `phucvu2`, `phucvu3` | `ROLE_WAITER` | Phục vụ |
| `letan1` | `ROLE_RECEPTIONIST` | Lễ tân |
| `thungan1` | `ROLE_CASHIER` | Thu ngân |
| `beptruong`, `daubep1` | `ROLE_INVENTORY_STAFF` | Bếp trưởng / Đầu bếp |

### Tài khoản Demo nhanh trên Frontend (mật khẩu: `123456`)
* `quanly` (**Quản lý**): Truy cập đủ 8 màn hình (`Thống kê doanh thu`, `Sơ đồ bàn`, `Đơn gọi món`, `Điều phối bếp`, `Thực đơn`, `Hóa đơn & Thanh toán`, `Mã giảm giá`, `Nhân viên`).
* `nhanvien` (**Nhân viên**): `Sơ đồ bàn`, `Đơn gọi món`, `Thực đơn`, `Hóa đơn & Thanh toán`, `Mã giảm giá`.
* `bep` (**Nhân viên bếp**): `Điều phối bếp`, `Thực đơn`.

---

## 5. Các luồng nghiệp vụ chính & Kiểm thử

* **Đặt bàn & Sơ đồ bàn**: Kiểm tra sức chứa, chặn trùng lịch ±2 giờ, khóa bi quan (`PESSIMISTIC_WRITE`) chống đặt/xếp bàn đồng thời, giải phóng bàn sau thanh toán.
* **Gọi món (POS) & Bếp (KDS)**: Khấu trừ tồn kho nguyên liệu nguyên tử (`deductStockAtomically`), hoàn kho khi hủy món chờ chế biến (`restoreStockAtomically`), báo hết nguyên liệu đồng bộ tức thời sang POS.
* **Hóa đơn & Thanh toán**: Tính giảm giá + VAT 8%, khóa bi quan chống thanh toán trùng, hỗ trợ tiền mặt (tính tiền thừa) & VietQR, xuất hóa đơn in nhiệt K80.
* **Bảo mật & Nhân sự**: JWT Access/Refresh Token, chống leo thang đặc quyền (chỉ `ROLE_ADMIN` mới tạo/sửa tài khoản Quản trị/Quản lý), tự động khóa đăng nhập nhân viên nghỉ phép/nghỉ việc.

### Chạy bộ kiểm thử tự động
```powershell
# Backend: 39 unit & Web/Security integration tests
cd backend
.\mvnw.cmd test

# Frontend: TypeScript check, 27 unit/service tests & build
cd ..\frontend
npm run lint
npx tsx --test src/utils/*.test.ts src/services/services.test.ts
npm run build
```

---

## 6. Ghi chú kiến trúc & Tích hợp
* Tầng `frontend/src/services/*` kết nối trực tiếp tới Backend REST API tại `VITE_API_BASE_URL` (mặc định `http://localhost:8080/api/v1`) kèm JWT Bearer Token và hỗ trợ đồng bộ dữ liệu trực tiếp giữa nhiều máy qua `RestaurantContext` + `TopBar`.
* Backend hỗ trợ profile `online` (`application-online.properties`) tối ưu cho Cloud MySQL (SSL, HikariCP `keepalive-time`, giới hạn pool phù hợp free-tier) và tích hợp trợ lý AI Gemini (`GEMINI_API_KEY`).
* Chi tiết thêm về quy ước phát triển Backend xem tại [backend/README.md](backend/README.md) và Frontend tại [frontend/README.md](frontend/README.md).
