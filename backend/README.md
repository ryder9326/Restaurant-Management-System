# Backend - Restaurant Management System

Ứng dụng REST API quản lý nghiệp vụ nhà hàng, được xây dựng bằng **Java 21**, **Spring Boot 3.5.7** và **MySQL**. Hệ thống sử dụng Spring Security và JWT để xác thực, phân quyền người dùng. Ngoài các chức năng quản lý nhà hàng, dự án còn tích hợp chatbot AI sử dụng Google Gemini nhằm hỗ trợ nhân viên tra cứu thông tin thực đơn.

## 1. Công nghệ sử dụng

- **Ngôn ngữ:** Java 21.
- **Framework:** Spring Boot 3.5.7.
- **Database:** MySQL 8.
- **ORM:** Spring Data JPA, Hibernate.
- **Bảo mật:** Spring Security, JWT.
- **Database Migration:** Flyway.
- **AI Chatbot:** Google Gemini API.
- **API Documentation:** Swagger UI.
- **Build Tool:** Maven.

## 2. Kiến trúc dự án

Mã nguồn nằm trong `src/main/java/restaurant` và được chia theo các phân hệ nghiệp vụ:

- `modules/auth`: Đăng nhập, làm mới JWT và hồ sơ nhân viên.
- `modules/reservation`: Quản lý khách hàng, bàn và đặt bàn.
- `modules/menuorder`: Quản lý thực đơn và gọi món.
- `modules/billing`: Quản lý hóa đơn, giảm giá, thanh toán và thống kê.
- `modules/hr`: Quản lý nhân viên và ca làm việc.
- `modules/inventory`: Quản lý nguyên liệu và cơ sở vật chất.
- `modules/chatbot`: Xử lý yêu cầu và tích hợp chatbot AI với Google Gemini.
- `common`: Cấu hình chung, bảo mật, phản hồi API và xử lý lỗi.

Trong mỗi phân hệ, luồng xử lý chính là:

`Controller → Service → Repository → Entity → MySQL`

- **Controller:** Tiếp nhận HTTP request và trả về response.
- **Service:** Xử lý nghiệp vụ và quản lý giao dịch.
- **Repository:** Truy cập và thao tác với dữ liệu.
- **Entity:** Ánh xạ các bảng trong database.
- **DTO:** Định nghĩa dữ liệu trao đổi giữa các tầng và API.

Mapper đảm nhiệm việc chuyển đổi giữa Entity và DTO. Các thành phần dùng chung được đặt trong `common` để tránh trùng lặp logic giữa các phân hệ.

## 3. Chức năng chatbot AI

Dự án tích hợp chatbot AI sử dụng **Google Gemini API**, cho phép nhân viên đặt câu hỏi bằng ngôn ngữ tự nhiên để tra cứu thông tin thực đơn.

### Các chức năng hiện tại

- Tra cứu danh sách món ăn trong thực đơn.
- Tra cứu giá của từng món ăn.
- Xem thông tin và mô tả món ăn.
- Kiểm tra các món đang kinh doanh hoặc đã ngừng kinh doanh.
- Tìm kiếm và gợi ý món ăn theo mức giá.
- Hỗ trợ lựa chọn món ăn dựa trên thông tin thực đơn hiện có.

### Cách hoạt động

Chatbot được xử lý hoàn toàn thông qua Backend. Frontend không gọi trực tiếp Google Gemini API.

Luồng xử lý:

`Frontend → ChatController → ChatService → MenuOrderService → MySQL`

Quy trình hoạt động:

1. Frontend gửi câu hỏi của người dùng đến API chatbot.
2. Backend tiếp nhận yêu cầu và lấy dữ liệu thực đơn từ database.
3. Backend gửi câu hỏi cùng dữ liệu thực đơn đến Google Gemini API.
4. Gemini phân tích thông tin và tạo câu trả lời.
5. Backend nhận kết quả và trả về cho Frontend.

Chatbot sử dụng dữ liệu từ hệ thống để trả lời, không trực tiếp thực hiện các thao tác thêm, sửa hoặc xóa dữ liệu trong database.

## 4. Cài đặt và chạy Backend

### 4.1. Yêu cầu môi trường

- JDK 21.
- Maven.
- MySQL 8.
- IntelliJ IDEA (khuyến nghị).

### 4.2. Tạo database

Tạo database có tên `quanlynhahang` với charset `utf8mb4` và collation `utf8mb4_unicode_ci`.

```sql
CREATE DATABASE quanlynhahang
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;
```

Có thể sử dụng cửa sổ Database trong IntelliJ IDEA để thiết lập kết nối đến MySQL:

1. Mở Database ở thanh công cụ bên phải.
2. Thêm kết nối MySQL.
3. Nhập thông tin host, port, username và password.
4. Chọn Test Connection.
5. Nhấn Apply → OK.

### 4.3. Cấu hình biến môi trường

Dự án sử dụng các biến môi trường để quản lý thông tin bảo mật và kết nối dịch vụ.

| Biến môi trường | Mô tả |
|---|---|
| `JWT_SECRET` | Khóa bí mật dùng để tạo và xác thực JWT Token. |
| `DB_USERNAME` | Tên người dùng MySQL (mặc định là `root`). |
| `DB_PASSWORD` | Mật khẩu kết nối MySQL. |
| `GEMINI_API_KEY` | API Key dùng để kết nối Google Gemini cho chức năng chatbot. |

**Cấu hình trên IntelliJ IDEA:**

1. Chọn Run → Edit Configurations.
2. Chọn cấu hình chạy `RestaurantApplication`.
3. Tìm mục Environment Variables.
4. Thêm các biến môi trường sau:

```text
JWT_SECRET=your_base64_jwt_secret;DB_USERNAME=root;DB_PASSWORD=your_database_password;GEMINI_API_KEY=your_gemini_api_key
```

Thay các giá trị mẫu bằng thông tin tương ứng trên máy cá nhân.

**Lấy Gemini API Key:**

1. Truy cập [Google AI Studio](https://aistudio.google.com/apikey).
2. Đăng nhập bằng tài khoản Google.
3. Tạo API Key mới.
4. Sao chép API Key và cấu hình vào biến môi trường `GEMINI_API_KEY`.

Model Gemini hiện được cấu hình trong `application.properties`:

```properties
gemini.api.model=gemini-3.8-flash
```

### 4.4. Cấu hình Maven

1. Chuột phải vào file `pom.xml`.
2. Chọn Add as Maven Project nếu dự án chưa được nhận diện là Maven Project.
3. Mở cửa sổ Maven ở thanh công cụ bên phải.
4. Chọn Reload All Maven Projects để tải các dependencies.

### 4.5. Chạy Backend

Trên IntelliJ IDEA:

1. Chọn Run → Edit Configurations.
2. Chọn cấu hình `RestaurantApplication`.
3. Tại mục Active Profiles, nhập `dev`.
4. Nhấn Apply.
5. Chạy file `RestaurantApplication.java`.

Hoặc chạy bằng PowerShell tại thư mục Backend:

```powershell
mvn spring-boot:run "-Dspring-boot.run.profiles=dev"
```

### 4.6. Khởi tạo dữ liệu database

Flyway được sử dụng để quản lý quá trình khởi tạo và cập nhật cấu trúc database.

Migration hiện tại:

`V1__initialize_quanlynhahang.sql`

File migration bao gồm schema từ `database/schema.sql` và dữ liệu mẫu từ `database/seed.sql`.

Không cần nạp thủ công hai file nguồn trước khi chạy Flyway.

Mật khẩu tài khoản mẫu `123456` được lưu dưới dạng BCrypt để tương thích với Spring Security.

## 5. API

- **Base URL:** `http://localhost:8080/api/v1`
- **Swagger UI:** `http://localhost:8080/api/v1/swagger-ui.html`

Các API nghiệp vụ yêu cầu JWT Bearer Token, ngoại trừ endpoint đăng nhập và làm mới token. Quyền truy cập được cấu hình trong `common/security/SecurityConfig.java`.

Phản hồi thành công sử dụng `ApiResponse`. Các lỗi nghiệp vụ và lỗi validation được chuẩn hóa tại `common/exception/GlobalExceptionHandler.java`.


## 6. Quy ước khi phát triển

- Thêm chức năng vào đúng phân hệ nghiệp vụ.
- Giữ Controller mỏng, xử lý nghiệp vụ trong Service.
- Sử dụng DTO cho dữ liệu API, không trả Entity trực tiếp.
- Đánh dấu các giao dịch ghi dữ liệu bằng `@Transactional`.
- Thêm thay đổi cấu trúc database bằng migration Flyway mới; không sửa migration đã chạy ở môi trường dùng chung.
- Bổ sung kiểm tra đầu vào, phân quyền và kiểm thử cho các chức năng mới.
- Không commit API Key, JWT Secret hoặc mật khẩu database lên GitHub. Mỗi thành viên cần tự cấu hình các biến môi trường trên máy cá nhân.