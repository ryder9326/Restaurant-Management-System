# Tài liệu REST API & Phân quyền RBAC

- **Base URL mặc định:** `http://localhost:8080/api/v1`
- **Swagger UI:** `http://localhost:8080/api/v1/swagger-ui.html`
- **Cơ chế xác thực:** Stateless JWT (`Authorization: Bearer <accessToken>`)

---

## 1. Ma trận phân quyền theo vai trò (Spring Security)

| Nhóm endpoint | Public | `MANAGER` / `ADMIN` | `WAITER` | `RECEPTIONIST` | `CASHIER` | `INVENTORY_STAFF` |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| `/auth/login`, `/auth/refresh`, Swagger | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `/auth/me`, `/chat` | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `/hr/**` (Quản lý nhân sự & ca làm) | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `GET /inventory/**` | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `POST/PUT/PATCH /inventory/**` | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ |
| `GET /reservations/tables/**` | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `/reservations/**` (còn lại) | ❌ | ✅ | ✅ | ✅ | ✅ | ❌ |
| `GET /menu-orders/menu/**` | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `GET /menu-orders/**`, `PATCH /menu-orders/orders/status` | ❌ | ✅ | ✅ | ❌ | ✅ | ✅ |
| `PUT /menu-orders/menu/**` | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ |
| `DELETE /menu-orders/menu/**` | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `POST /menu-orders/**` | ❌ | ✅ | ✅ | ❌ | ✅ | ❌ |
| `/billing/**` (Hóa đơn, giảm giá, thanh toán, thống kê) | ❌ | ✅ | ❌ | ❌ | ✅ | ❌ |

---

## 2. Danh sách Endpoint theo phân hệ

### 2.1. Auth (`/auth`)
| Method | Endpoint | Mô tả |
|---|---|---|
| `POST` | `/auth/login` | Đăng nhập, trả về Access Token + Refresh Token |
| `POST` | `/auth/refresh` | Làm mới Access Token bằng Refresh Token |
| `GET` | `/auth/me` | Lấy thông tin hồ sơ người dùng đang đăng nhập |

### 2.2. Đặt bàn & Khách hàng (`/reservations`)
| Method | Endpoint | Mô tả |
|---|---|---|
| `POST` | `/reservations/customers` | Tạo khách hàng mới |
| `GET` | `/reservations/customers` | Danh sách khách hàng |
| `GET` | `/reservations/customers/by-phone` | Tìm khách hàng theo số điện thoại |
| `POST` | `/reservations/tables` | Tạo bàn mới |
| `GET` | `/reservations/tables` | Danh sách tất cả bàn |
| `GET` | `/reservations/tables/available` | Danh sách bàn trống |
| `PATCH` | `/reservations/tables/{maBan}/status` | Cập nhật trạng thái bàn |
| `POST` | `/reservations/bookings` | Tạo phiếu đặt bàn |
| `POST` | `/reservations/seat` | Xếp khách vào bàn |
| `POST` | `/reservations/tables/{maBan}/release` | Giải phóng bàn sau khi khách rời đi |
| `GET` | `/reservations/bookings/details` | Chi tiết các phiếu đặt bàn |
| `GET` | `/reservations/stats/by-area` | Thống kê bàn theo khu vực |

### 2.3. Thực đơn & Gọi món (`/menu-orders`)
| Method | Endpoint | Mô tả |
|---|---|---|
| `GET` | `/menu-orders/menu` | Danh sách thực đơn |
| `GET` | `/menu-orders/menu/search` | Tìm kiếm món ăn |
| `POST` | `/menu-orders/menu` | Thêm món ăn mới |
| `PUT` | `/menu-orders/menu/{maMon}` | Cập nhật thông tin / trạng thái món ăn |
| `DELETE` | `/menu-orders/menu/{maMon}` | Xóa (mềm) món ăn |
| `GET` | `/menu-orders/orders` | Danh sách đơn gọi món |
| `POST` | `/menu-orders/orders` | Tạo đơn gọi món mới (POS) |
| `PATCH` | `/menu-orders/orders/status` | Cập nhật trạng thái món tại bếp (KDS) |
| `GET` | `/menu-orders/orders/stats/by-date` | Thống kê đơn gọi món theo ngày |
| `GET` | `/menu-orders/orders/by-customer-phone` | Tra cứu đơn theo SĐT khách |

### 2.4. Hóa đơn, Giảm giá & Thống kê (`/billing`)
| Method | Endpoint | Mô tả |
|---|---|---|
| `POST` | `/billing/discounts` | Tạo mã giảm giá |
| `GET` | `/billing/discounts/active` | Danh sách mã giảm giá đang hiệu lực |
| `DELETE` | `/billing/discounts/{code}` | Xóa mã giảm giá |
| `POST` | `/billing/invoices` | Lập hóa đơn |
| `GET` | `/billing/invoices/{maHD}` | Xem chi tiết hóa đơn |
| `POST` | `/billing/payments` | Thực hiện thanh toán |
| `GET` | `/billing/payments/details` | Chi tiết lịch sử thanh toán |
| `GET` | `/billing/analytics/best-selling-dishes` | Thống kê món bán chạy |
| `GET` | `/billing/analytics/revenue-by-area` | Thống kê doanh thu theo khu vực |
| `GET` | `/billing/analytics/customer-discounts` | Thống kê sử dụng mã giảm giá |

### 2.5. Nhân sự (`/hr`)
| Method | Endpoint | Mô tả |
|---|---|---|
| `GET` | `/hr/employees` | Danh sách nhân viên |
| `GET` | `/hr/employees/{maNV}` | Chi tiết nhân viên |
| `POST` | `/hr/employees` | Thêm nhân viên mới |
| `PUT` | `/hr/employees/{maNV}` | Cập nhật thông tin / trạng thái nhân viên |
| `DELETE` | `/hr/employees/{maNV}` | Xóa (mềm) nhân viên |
| `POST` | `/hr/employees/{maNV}/manager/{managerId}` | Gán người quản lý |
| `POST` | `/hr/shifts` | Tạo ca làm việc |
| `GET` | `/hr/shifts` | Danh sách ca làm việc |
| `POST` | `/hr/employees/{maNV}/serve-table/{maBan}` | Phân công phục vụ bàn |
| `POST` | `/hr/employees/{maNV}/receive-customer/{maKH}` | Ghi nhận đón tiếp khách |
| `GET` | `/hr/serving-status` | Trạng thái phục vụ hiện tại |

### 2.6. Kho nguyên liệu & Cơ sở vật chất (`/inventory`)
| Method | Endpoint | Mô tả |
|---|---|---|
| `GET` | `/inventory/ingredients` | Danh sách nguyên liệu |
| `POST` | `/inventory/ingredients` | Thêm nguyên liệu |
| `PUT` | `/inventory/ingredients/{maNguyenLieu}` | Cập nhật nguyên liệu |
| `PATCH` | `/inventory/ingredients/{maNguyenLieu}/import` | Nhập thêm số lượng tồn kho |
| `POST` | `/inventory/ingredients/{maNguyenLieu}/suppliers` | Thêm nhà cung cấp nguyên liệu |
| `GET` | `/inventory/ingredients/by-dish` | Tra cứu nguyên liệu theo món ăn |
| `GET` | `/inventory/ingredients/expiring` | Danh sách nguyên liệu sắp hết hạn |
| `GET` | `/inventory/ingredients/low-stock` | Danh sách nguyên liệu sắp hết hàng |
| `GET` | `/inventory/facilities` | Danh sách cơ sở vật chất |
| `POST` | `/inventory/facilities` | Thêm cơ sở vật chất |
| `PATCH` | `/inventory/facilities/{maTaiSan}/status` | Cập nhật tình trạng cơ sở vật chất |
| `POST` | `/inventory/facilities/{maTaiSan}/suppliers` | Thêm nhà cung cấp cơ sở vật chất |

### 2.7. Trợ lý AI Chatbot (`/chat`)
| Method | Endpoint | Mô tả |
|---|---|---|
| `POST` | `/chat` | Gửi câu hỏi nghiệp vụ nhà hàng tới trợ lý AI (Groq API) |