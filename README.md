# Restaurant Management System (Bếp Việt)

Hệ thống quản lý vận hành nhà hàng Full-Stack (**Đặt bàn · Gọi món POS · Điều phối Bếp KDS · Thực đơn · Hóa đơn & Thanh toán VietQR · Mã giảm giá · Nhân sự · Thùng rác · Trợ lý AI nhà hàng**), được phát triển theo kiến trúc tách biệt Frontend SPA và Backend REST API, hỗ trợ **dùng chung Database Online** và **đồng bộ giao diện trực tiếp** giữa nhiều máy.

- **Repository**: [https://github.com/ryder9326/Restaurant-Management-System](https://github.com/ryder9326/Restaurant-Management-System)
- **Nhánh hiện tại**: `version-2` (hợp nhất đầy đủ tính năng từ `main` + chuẩn hóa DB/BE/FE, profile `online` cho Cloud MySQL, đồng bộ giao diện real-time, bộ test tự động và quy trình cài đặt nhanh).

---

## 1. Công nghệ sử dụng

| Lớp | Công nghệ chính |
|---|---|
| **Backend** | Java 21, Spring Boot 3.5.7, Spring Data JPA (Hibernate), Spring Security + JWT (`jjwt`), Flyway, OpenAPI / Swagger, Google Gemini API |
| **Database** | MySQL 8.4 (`quanlynhahang`, 24 bảng quan hệ, charset `utf8mb4_unicode_ci`) — hỗ trợ cả Local/Docker & Cloud MySQL |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Recharts, Lucide Icons, `react-markdown` |

---

## 2. Cấu trúc dự án

```text
Restaurant-Management-System/
├── backend/                     # Spring Boot REST API (cổng 8080, context-path /api/v1)
│   ├── mvnw, mvnw.cmd, .mvn/    # Maven Wrapper (không cần cài sẵn Maven toàn cục)
│   └── src/
│       ├── main/java/restaurant/
│       │   ├── common/          # Security, JWT, CORS, JPA Auditing, GlobalExceptionHandler
│       │   └── modules/         # auth, reservation, menuorder, billing, hr, inventory, chatbot
│       ├── main/resources/
│       │   ├── application.properties         # Cấu hình mặc định
│       │   ├── application-dev.properties     # Cấu hình dev cục bộ
│       │   ├── application-online.properties  # Tối ưu HikariCP/SSL cho Cloud MySQL
│       │   └── db/migration/    # V1__initialize_quanlynhahang.sql (Flyway)
│       └── test/java/           # 39 unit & Web/Security integration tests
├── frontend/                    # React + Vite SPA (cổng 3000)
│   └── src/
│       ├── components/          # UI dùng chung, TopBar (live sync), ChatbotWidget, VietQR, K80
│       ├── context/             # RestaurantContext (đồng bộ trực tiếp mỗi 5s + focus tab)
│       ├── hooks/               # useAsyncData (hỗ trợ auto-sync ngầm)
│       ├── pages/               # Dashboard, Bàn, POS, Bếp, Thực đơn, Hóa đơn, Giảm giá, Nhân viên, Thùng rác
│       ├── services/            # Kết nối trực tiếp REST API /api/v1
│       └── utils/               # RBAC, tính tiền/VAT/giảm giá, FIFO bếp, thống kê CSV + unit tests
├── database/                    # Script SQL gốc (schema.sql, seed.sql)
├── docker-compose.yml           # MySQL 8.4 container (tự tạo DB quanlynhahang)
├── setup.ps1 / setup.sh         # Script cài đặt nhanh sau khi clone/pull
├── dev.ps1 / dev.sh             # Script khởi chạy đồng thời DB + Backend + Frontend
├── .env.example                 # Biến môi trường mẫu (Local/Docker DB)
└── .env.online.example          # Biến môi trường mẫu (Online Cloud MySQL)
```

---

## 3. Yêu cầu môi trường

- **Git**
- **JDK 21** (Maven đã được tích hợp sẵn qua `backend/mvnw` / `backend/mvnw.cmd`)
- **Node.js 20+** (kèm `npm`)
- **Database MySQL** — chọn 1 trong 3 hình thức:
    1. **Docker Desktop** *(khuyên dùng khi chạy trên 1 máy)*
    2. **MySQL 8 cài sẵn cục bộ** (`root` / mật khẩu mặc định `123456`)
    3. **Cloud MySQL Online** *(Aiven, TiDB Cloud, Railway, Google Cloud SQL... — dùng chung giữa nhiều máy)*

---

## 4. Cách thức thiết lập & chạy ứng dụng

### Bước 0: Clone dự án & chuyển sang nhánh `version-2`

```bash
git clone https://github.com/ryder9326/Restaurant-Management-System.git
cd Restaurant-Management-System
git checkout version-2
```

---

### Kịch bản A: Chạy nhanh trên 1 máy (Database cục bộ / Docker)

#### 1. Cài đặt (chỉ chạy 1 lần)

- **Windows (PowerShell)**:

  ```powershell
  .\setup.ps1
  ```

- **macOS / Linux**:

  ```bash
  chmod +x setup.sh dev.sh
  ./setup.sh
  ```

Script `setup` sẽ tự động:

1. Tạo `.env` (từ `.env.example`) và `frontend/.env.local` (từ `frontend/.env.example`) nếu chưa tồn tại.
2. Cài đặt dependencies Frontend (`npm install`).
3. Tải dependencies và biên dịch sẵn Backend qua Maven Wrapper.
4. Khởi động MySQL container (`restaurant-mysql`) nếu Docker đang mở; nếu dùng MySQL cài sẵn, Backend sẽ tự tạo database `quanlynhahang` (`createDatabaseIfNotExist=true`) và Flyway tự chạy `V1__initialize_quanlynhahang.sql`.

#### 2. Khởi chạy toàn bộ hệ thống

- **Windows (PowerShell)**:

  ```powershell
  .\dev.ps1
  ```

- **macOS / Linux**:

  ```bash
  ./dev.sh
  ```

#### (Tùy chọn) Chạy tay từng thành phần không qua script

Nếu muốn tự mở từng terminal riêng:

1. **Database**: `docker compose up -d mysql` (hoặc đảm bảo MySQL 8 đang chạy ở cổng `3306`).
2. **Backend**:

   ```powershell
   cd backend
   .\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=dev"
   ```

   *(macOS/Linux: `./mvnw spring-boot:run -Dspring-boot.run.profiles=dev`)*

3. **Frontend**:

   ```powershell
   npm --prefix frontend run dev
   ```

---

### Kịch bản B: Dùng chung Database Online cho nhiều máy & đồng bộ giao diện trực tiếp

Khi nhiều máy cùng chạy ứng dụng và muốn **thấy ngay dữ liệu cập nhật trực tiếp của nhau** (đặt bàn, gọi món, trạng thái bếp, thanh toán, thực đơn, nhân viên...):

#### 1. Tạo 1 MySQL Database Online miễn phí (làm 1 lần)

Bạn có thể dùng bất kỳ nhà cung cấp Cloud MySQL nào (ví dụ **Aiven Free MySQL**, **TiDB Cloud Serverless**, **Railway MySQL**) để lấy 4 thông số:

- `HOST` & `PORT` (ví dụ Aiven `mysql-xxxx.aivencloud.com:12345`, TiDB `gateway01....tidbcloud.com:4000`)
- `DATABASE_NAME` (ví dụ `defaultdb` hoặc `quanlynhahang` đã tạo sẵn trên cloud)
- `DB_USERNAME` & `DB_PASSWORD`

#### 2. Cấu hình `.env` trên mỗi máy

1. Copy file `.env.online.example` thành `.env` ở thư mục gốc của dự án:

   ```powershell
   Copy-Item .env.online.example .env
   ```

   *(macOS/Linux: `cp .env.online.example .env`)*

2. Mở `.env` và điền thông số Cloud MySQL của bạn:

   ```env
   DB_URL=jdbc:mysql://<HOST>:<PORT>/<DATABASE_NAME>?useSSL=true&sslMode=REQUIRED&serverTimezone=Asia/Ho_Chi_Minh&allowPublicKeyRetrieval=true&characterEncoding=UTF-8
   DB_USERNAME=<CLOUD_DB_USER>
   DB_PASSWORD=<CLOUD_DB_PASSWORD>
   ```

   > **Lưu ý với Cloud MySQL**: Không thêm `createDatabaseIfNotExist=true` nếu user cloud không có quyền `CREATE DATABASE` — hãy dùng tên database đã được cấp sẵn (ví dụ `defaultdb`). Ở lần chạy đầu tiên, **Flyway** sẽ tự động tạo toàn bộ 24 bảng và dữ liệu mẫu lên DB Online.

#### 3. Khởi chạy

Chạy `.\dev.ps1` (Windows) hoặc `./dev.sh` (macOS/Linux) như bình thường:

- Script tự phát hiện `DB_URL` không phải `localhost`/`127.0.0.1`, **tự động bỏ qua Docker MySQL cục bộ** và kích hoạt Spring profile `dev,online` (`application-online.properties` tối ưu `keepalive-time=60000`, `maximum-pool-size=5` cho Cloud DB).
- **Đồng bộ giao diện trực tiếp (Live UI Sync)**:
    - `RestaurantContext` tự động đồng bộ ngầm toàn bộ dữ liệu vận hành (Bàn, Thực đơn, Đơn gọi món, Hóa đơn, Mã giảm giá) mỗi **5 giây** khi tab trình duyệt đang mở (có thể chỉnh qua `VITE_SYNC_INTERVAL_MS` trong `frontend/.env.local`).
    - Trang Nhân viên (`EmployeesPage`) và Thùng rác (`TrashPage`) cũng tự đồng bộ ngầm mỗi 5 giây.
    - Khi bạn chuyển từ cửa sổ/tab khác quay lại ứng dụng, giao diện tự động kéo dữ liệu mới nhất ngay lập tức.
    - Trên thanh `TopBar` có pill trạng thái **`Đồng bộ · HH:mm:ss`** (chấm xanh) cho phép bấm để đồng bộ thủ công bất kỳ lúc nào.

---

### Kịch bản C: Cấu hình mở rộng (Trợ lý AI nhà hàng & Mạng LAN)

#### 1. Bật Trợ lý AI nhà hàng

Chatbot sử dụng **Google Gemini API** để hỗ trợ nhân viên tra cứu thông tin liên quan đến hoạt động nhà hàng.

- Truy cập [Google AI Studio](https://aistudio.google.com/apikey).
- Đăng nhập bằng tài khoản Google.
- Tạo API Key và cấu hình vào file `.env` ở thư mục gốc:

  ```env
  GEMINI_API_KEY=your_gemini_api_key_here
  GEMINI_API_MODEL=gemini-3.8-flash
  ```

Chatbot được xử lý ở Backend; Frontend chỉ gửi câu hỏi đến API của hệ thống, không trực tiếp sử dụng Gemini API Key.

**Phạm vi hỗ trợ của chatbot:**

- Tra cứu thông tin thực đơn, giá bán và mô tả món ăn.
- Tìm kiếm, so sánh món ăn theo mức giá và tiêu chí phù hợp.
- Tra cứu tình trạng kinh doanh của món ăn.
- Hỗ trợ trả lời các câu hỏi nghiệp vụ nhà hàng dựa trên dữ liệu được Backend cung cấp.

**Nguyên tắc trả lời:**

- Chatbot là trợ lý AI của hệ thống quản lý nhà hàng, không phải chatbot hỏi đáp tổng quát.
- Chỉ hỗ trợ các câu hỏi thuộc phạm vi hoạt động nhà hàng.
- Với câu hỏi không liên quan, chatbot sẽ từ chối và thông báo phạm vi hỗ trợ.
- Câu trả lời nghiệp vụ phải dựa trên dữ liệu hệ thống; không tự suy đoán hoặc tạo ra thông tin không có trong dữ liệu.
- Chatbot phục vụ tra cứu thông tin, không trực tiếp thêm, sửa hoặc xóa dữ liệu trong database.

**Luồng xử lý:**

```text
Frontend (ChatbotWidget)
        |
        v
ChatController
        |
        v
ChatService
        |
        +----> Service nghiệp vụ
        |          |
        |          v
        |       Repository
        |          |
        |          v
        |         MySQL
        |
        v
Google Gemini API
        |
        v
ChatResponseDTO
        |
        v
Frontend hiển thị câu trả lời
```

#### 2. Chia sẻ 1 Backend cho các máy khác trong mạng LAN

(không cần chạy Backend trên máy khách)

- Trên máy chủ chạy Backend, thêm IP LAN của máy chủ/máy khách vào `.env`:

  ```env
  CORS_ALLOWED_ORIGINS=http://localhost:3000,http://<IP_LAN_MAY_KHACH>:3000
  ```

- Trên máy khách, sửa `frontend/.env.local`:

  ```env
  VITE_API_BASE_URL=http://<IP_LAN_MAY_CHU>:8080/api/v1
  ```

#### 3. Chỉ chạy giao diện Frontend

(khi Backend đã chạy ở nơi khác)

```powershell
.\dev.ps1 -FrontendOnly
```

*(hoặc `./dev.sh --frontend-only`)*

---

## 5. Địa chỉ truy cập & Tài khoản mẫu

| Dịch vụ | URL mặc định |
|---|---|
| **Frontend (Bếp Việt)** | `http://localhost:3000` |
| **Backend REST API** | `http://localhost:8080/api/v1` |
| **Swagger UI (OpenAPI)** | `http://localhost:8080/api/v1/swagger-ui.html` |

### Tài khoản đăng nhập trong DB mẫu (mật khẩu chung: `123456`)

| Tài khoản | Vai trò Spring Security | Quyền truy cập trên Frontend |
|---|---|---|
| `quanly1`, `quanly2` | `ROLE_MANAGER` | Đầy đủ các màn hình (Dashboard, Sơ đồ bàn, Gọi món POS, Điều phối bếp, Thực đơn, Hóa đơn, Mã giảm giá, Nhân viên, Thùng rác) |
| `phucvu1`, `phucvu2`, `phucvu3` | `ROLE_WAITER` | Sơ đồ bàn, Đơn gọi món, Thực đơn, Hóa đơn & Thanh toán, Mã giảm giá |
| `letan1` | `ROLE_RECEPTIONIST` | Sơ đồ bàn & đặt bàn |
| `thungan1` | `ROLE_CASHIER` | Sơ đồ bàn, Đơn gọi món, Thực đơn, Hóa đơn & Thanh toán, Mã giảm giá |
| `beptruong`, `daubep1` | `ROLE_INVENTORY_STAFF` | Điều phối bếp KDS, Thực đơn (báo hết/còn món) |

---

## 6. Kiểm thử tự động (Testing)

### Chạy offline (không cần MySQL đang chạy)

```powershell
# 1. Backend: 39 unit & Web/Security integration tests
cd backend
.\mvnw.cmd test

# 2. Frontend: TypeScript check, 19 unit tests & production build
cd ..\frontend
npm run lint
npm run build
```

---

## 7. Xử lý sự cố thường gặp

- **PowerShell chặn chạy `.ps1` (`running scripts is disabled`)**:

  ```powershell
  Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
  .\setup.ps1
  ```

- **Lỗi kết nối Cloud MySQL (`Access denied` hoặc `Unknown database`)**:  
  Kiểm tra lại `DB_URL` không chứa `createDatabaseIfNotExist=true` nếu user cloud bị giới hạn quyền, và đảm bảo IP máy của bạn đã được whitelist trên trang quản trị Cloud DB (ví dụ Aiven / TiDB Cloud).

- **Xung đột cổng `3000` / `8080` / `3306`**:  
  Có thể đổi `SERVER_PORT` hoặc `DB_PORT` trong `.env` và cập nhật `VITE_API_BASE_URL` trong `frontend/.env.local`.

---

## 8. Tài liệu chi tiết theo phân hệ

- Backend: [backend/README.md](backend/README.md)
- Frontend: [frontend/README.md](frontend/README.md)