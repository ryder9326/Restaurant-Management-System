# Thiết kế Cơ sở dữ liệu (`quanlynhahang`)

Hệ thống sử dụng **MySQL 8.4** (charset `utf8mb4_unicode_ci`) với **24 bảng quan hệ** được quản lý phiên bản qua Flyway (`V1__initialize_quanlynhahang.sql`, `V2__refresh_ingredient_expiry_dates.sql`) và script gốc tại `database/schema.sql`.

---

## 1. Phân nhóm 24 bảng theo phân hệ

### A. Nhân sự & Phân quyền (HR & Auth)
| Bảng | Mô tả | Khóa ngoại chính |
|---|---|---|
| `nhanvien` | Thông tin nhân viên, tài khoản đăng nhập, vai trò (`ChucVu`), trạng thái làm việc | — |
| `calamviec` | Lịch phân ca làm việc theo ngày và buổi | `MaNV -> nhanvien` |
| `quanlynv` | Quan hệ quản lý giữa quản lý và nhân viên | `MaNVQuanLy, MaNVBiQuanLy -> nhanvien` |

### B. Khách hàng, Bàn ăn & Đặt bàn (Reservation)
| Bảng | Mô tả | Khóa ngoại chính |
|---|---|---|
| `khachhang` | Thông tin khách hàng (họ tên, SĐT, email) | — |
| `banan` | Danh sách bàn, khu vực, sức chứa, trạng thái bàn | — |
| `datban` | Phiếu đặt bàn (thời gian đặt, số lượng khách, trạng thái) | `MaBan -> banan` |
| `dattruoc` | Liên kết khách hàng với phiếu đặt bàn | `MaKH -> khachhang`, `MaDatBan -> datban` |
| `dontiep` | Ghi nhận nhân viên đón tiếp khách hàng | `MaNV -> nhanvien`, `MaKH -> khachhang` |
| `ngoi` | Ghi nhận khách hàng đang ngồi tại bàn | `MaKH -> khachhang`, `MaBan -> banan` |
| `phucvu` | Ghi nhận nhân viên phục vụ bàn | `MaNV -> nhanvien`, `MaBan -> banan` |

### C. Thực đơn & Gọi món (Menu & Order / KDS)
| Bảng | Mô tả | Khóa ngoại chính |
|---|---|---|
| `thucdon` | Danh sách món ăn, giá bán, danh mục, ảnh, trạng thái kinh doanh | — |
| `datmon` | Chi tiết đơn gọi món của khách (số lượng, trạng thái chế biến KDS, ghi chú) | `MaKH -> khachhang`, `MaMon -> thucdon` |

### D. Kho nguyên liệu & Cơ sở vật chất (Inventory)
| Bảng | Mô tả | Khóa ngoại chính |
|---|---|---|
| `nguyenlieu` | Danh sách nguyên liệu tồn kho, đơn vị, hạn sử dụng | `MaNV -> nhanvien` |
| `cungcapnl` | Thông tin nhà cung cấp nguyên liệu | `MaNguyenLieu -> nguyenlieu` |
| `nguyenlieumonan` | Định mức / liên kết nguyên liệu tạo nên món ăn | `MaNguyenLieu -> nguyenlieu`, `MaMon -> thucdon` |
| `cosovatchat` | Quản lý tài sản, trang thiết bị nhà hàng | `MaNV -> nhanvien` |
| `cungcapcsvc` | Thông tin nhà cung cấp cơ sở vật chất | `MaTaiSan -> cosovatchat` |

### E. Hóa đơn, Giảm giá & Thanh toán (Billing & Analytics)
| Bảng | Mô tả | Khóa ngoại chính |
|---|---|---|
| `hoadon` | Hóa đơn thanh toán (thời gian lập, tổng tiền, trạng thái) | — |
| `bantronghoadon` | Liên kết phiếu đặt bàn thuộc hóa đơn | `MaDatBan -> datban`, `MaHD -> hoadon` |
| `monantronghoadon` | Chi tiết món ăn và số lượng trong hóa đơn | `MaHD -> hoadon`, `MaMon -> thucdon` |
| `giamgia` | Danh mục mã giảm giá (tỷ lệ/số tiền, hạn sử dụng, điều kiện) | — |
| `magiamgiahoadon` | Liên kết mã giảm giá áp dụng cho hóa đơn | `MaHD -> hoadon`, `MaGiamGia -> giamgia` |
| `sudunggiamgia` | Lịch sử khách hàng sử dụng mã giảm giá | `MaKH -> khachhang`, `MaGiamGia -> giamgia` |
| `thanhtoan` | Giao dịch thanh toán (tiền mặt, chuyển khoản VietQR, thẻ) | `MaKH -> khachhang`, `MaHD -> hoadon` |

---

## 2. Sơ đồ quan hệ cốt lõi (ERD)

```mermaid
erDiagram
    nhanvien ||--o{ calamviec : "co"
    nhanvien ||--o{ nguyenlieu : "quan ly"
    nhanvien ||--o{ cosovatchat : "quan ly"
    nhanvien ||--o{ phucvu : "thuc hien"
    banan ||--o{ phucvu : "duoc phuc vu"
    banan ||--o{ datban : "co phieu"
    khachhang ||--o{ dattruoc : "dat"
    datban ||--o{ dattruoc : "thuoc"
    khachhang ||--o{ datmon : "goi"
    thucdon ||--o{ datmon : "duoc goi"
    nguyenlieu ||--o{ nguyenlieumonan : "su dung trong"
    thucdon ||--o{ nguyenlieumonan : "can"
    hoadon ||--o{ monantronghoadon : "gom"
    thucdon ||--o{ monantronghoadon : "xuat hien"
    hoadon ||--o{ bantronghoadon : "gan"
    datban ||--o{ bantronghoadon : "thuoc"
    hoadon ||--o{ magiamgiahoadon : "ap dung"
    giamgia ||--o{ magiamgiahoadon : "duoc dung"
    khachhang ||--o{ thanhtoan : "thanh toan"
    hoadon ||--o{ thanhtoan : "duoc thanh toan"
```

---

## 3. Cơ chế Migration
- **Flyway** tự động chạy khi khởi động Spring Boot Backend (`spring.flyway.enabled=true`).
- `V1__initialize_quanlynhahang.sql`: Khởi tạo toàn bộ 24 bảng và dữ liệu mẫu ban đầu.
- `V2__refresh_ingredient_expiry_dates.sql`: Cập nhật hạn sử dụng nguyên liệu mẫu để tránh trạng thái hết hạn khi demo.