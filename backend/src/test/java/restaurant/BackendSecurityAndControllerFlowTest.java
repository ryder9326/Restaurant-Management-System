package restaurant;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.FilterType;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import restaurant.common.config.CorsConfig;
import restaurant.common.config.JpaAuditingConfig;
import restaurant.common.exception.BusinessConflictException;
import restaurant.common.exception.ErrorCode;
import restaurant.common.exception.ResourceNotFoundException;
import restaurant.common.response.PageResponse;
import restaurant.common.security.*;
import restaurant.modules.auth.controller.AuthController;
import restaurant.modules.auth.dto.JwtAuthResponseDTO;
import restaurant.modules.auth.dto.LoginRequestDTO;
import restaurant.modules.auth.enums.Role;
import restaurant.modules.auth.service.AuthService;
import restaurant.modules.billing.controller.BillingAndAnalyticsController;
import restaurant.modules.billing.dto.ThanhToanRequestDTO;
import restaurant.modules.billing.enums.PhuongThucThanhToan;
import restaurant.modules.billing.service.BillingAndAnalyticsService;
import restaurant.modules.hr.controller.NhanVienController;
import restaurant.modules.hr.service.NhanVienService;
import restaurant.modules.inventory.controller.InventoryController;
import restaurant.modules.inventory.dto.NguyenLieuDTO;
import restaurant.modules.inventory.service.InventoryService;
import restaurant.modules.menuorder.controller.MenuOrderController;
import restaurant.modules.menuorder.dto.DatMonRequestDTO;
import restaurant.modules.menuorder.dto.DatMonResponseDTO;
import restaurant.modules.menuorder.enums.TrangThaiDatMon;
import restaurant.modules.menuorder.service.MenuOrderService;
import restaurant.modules.reservation.controller.ReservationController;
import restaurant.modules.reservation.dto.BanAnDTO;
import restaurant.modules.reservation.dto.KhachHangDTO;
import restaurant.modules.reservation.enums.TrangThaiBan;
import restaurant.modules.reservation.service.ReservationService;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(
        controllers = {
                AuthController.class,
                ReservationController.class,
                MenuOrderController.class,
                BillingAndAnalyticsController.class,
                NhanVienController.class,
                InventoryController.class
        },
        excludeFilters = @ComponentScan.Filter(
                type = FilterType.ASSIGNABLE_TYPE,
                classes = JpaAuditingConfig.class
        )
)
@Import({
        SecurityConfig.class,
        CorsConfig.class,
        JwtTokenProvider.class,
        JwtAuthenticationFilter.class,
        JwtAuthenticationEntryPoint.class,
        JwtAccessDeniedHandler.class
})
@TestPropertySource(properties = {
        "app.jwt.secret=404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970",
        "app.jwt.expiration-ms=3600000",
        "app.jwt.refresh-expiration-ms=86400000",
        "app.cors.allowed-origins=http://localhost:3000,http://localhost:5173"
})
class BackendSecurityAndControllerFlowTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @MockitoBean
    private CustomUserDetailsService customUserDetailsService;
    @MockitoBean
    private AuthService authService;
    @MockitoBean
    private ReservationService reservationService;
    @MockitoBean
    private MenuOrderService menuOrderService;
    @MockitoBean
    private BillingAndAnalyticsService billingService;
    @MockitoBean
    private NhanVienService nhanVienService;
    @MockitoBean
    private InventoryService inventoryService;

    private String issueTokenForRole(String username, String maNV, Role role) {
        CustomUserDetails details = CustomUserDetails.builder()
                .maNV(maNV)
                .username(username)
                .password("hashed")
                .role(role)
                .active(true)
                .build();
        when(customUserDetailsService.loadUserByUsername(username)).thenReturn(details);
        return jwtTokenProvider.generateTokenFromUserDetails(details);
    }

    @Test
    @DisplayName("Public endpoint /auth/login cho phép truy cập không cần JWT và chuẩn hóa lỗi validation")
    void publicLoginEndpoint_andValidation() throws Exception {
        JwtAuthResponseDTO authRes = JwtAuthResponseDTO.builder()
                .accessToken("jwt-access")
                .refreshToken("jwt-refresh")
                .maNV("NV01")
                .username("quanly1")
                .hoVaTen("Nguyễn Văn Hùng")
                .chucVu("Quản lý")
                .role(Role.ROLE_MANAGER)
                .build();
        when(authService.login(any(LoginRequestDTO.class))).thenReturn(authRes);

        mockMvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequestDTO("quanly1", "123456"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(1000))
                .andExpect(jsonPath("$.data.accessToken").value("jwt-access"))
                .andExpect(jsonPath("$.data.role").value("ROLE_MANAGER"));

        // Thiếu password -> 400 VALIDATION_ERROR
        mockMvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"quanly1\",\"password\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value(1001))
                .andExpect(jsonPath("$.validationErrors.password").exists());
    }

    @Test
    @DisplayName("Chặn truy cập 401 UNAUTHENTICATED khi thiếu Bearer JWT")
    void protectedEndpoint_withoutToken_returns401() throws Exception {
        mockMvc.perform(get("/hr/employees"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.errorCode").value(1004));
    }

    @Test
    @DisplayName("Kiểm tra phân quyền URL theo Role trên tất cả các phân hệ")
    void rbacMatrix_acrossAllModules() throws Exception {
        String managerToken = issueTokenForRole("quanly1", "NV01", Role.ROLE_MANAGER);
        String waiterToken = issueTokenForRole("phucvu1", "NV03", Role.ROLE_WAITER);
        String cashierToken = issueTokenForRole("thungan1", "NV08", Role.ROLE_CASHIER);
        String receptionistToken = issueTokenForRole("letan1", "NV09", Role.ROLE_RECEPTIONIST);
        String inventoryToken = issueTokenForRole("beptruong", "NV06", Role.ROLE_INVENTORY_STAFF);

        // /hr/** -> MANAGER được phép (200), WAITER bị chặn (403)
        when(nhanVienService.getAllNhanVien(any())).thenReturn(PageResponse.<restaurant.modules.hr.dto.NhanVienResponseDTO>builder()
                .content(List.of()).pageNo(0).pageSize(10).totalElements(0).totalPages(0).last(true).build());

        mockMvc.perform(get("/hr/employees").header("Authorization", "Bearer " + managerToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/hr/employees").header("Authorization", "Bearer " + waiterToken))
                .andExpect(status().isForbidden());

        // /inventory/** -> chỉ ADMIN/MANAGER/INVENTORY_STAFF (kể cả GET)
        when(inventoryService.getAllFacilities(any())).thenReturn(PageResponse.<restaurant.modules.inventory.dto.CoSoVatChatDTO>builder()
                .content(List.of()).pageNo(0).pageSize(10).totalElements(0).totalPages(0).last(true).build());
        NguyenLieuDTO nlDto = NguyenLieuDTO.builder()
                .maNguyenLieu("NL20").tenNguyenLieu("Tôm sú").donViTinh("Kg").luongTon(new BigDecimal("10")).build();
        when(inventoryService.createIngredient(any())).thenReturn(nlDto);

        mockMvc.perform(get("/inventory/facilities").header("Authorization", "Bearer " + inventoryToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/inventory/facilities").header("Authorization", "Bearer " + waiterToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/inventory/ingredients")
                        .header("Authorization", "Bearer " + waiterToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(nlDto)))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/inventory/ingredients")
                        .header("Authorization", "Bearer " + inventoryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(nlDto)))
                .andExpect(status().isCreated());

        // /reservations/** -> GET tables cho mọi role; tạo bàn mới chỉ MANAGER/ADMIN; đặt/hủy bàn chỉ MANAGER/RECEPTIONIST
        when(reservationService.getAvailableTablesByArea(null))
                .thenReturn(List.of(new BanAnDTO("BAN03", "Tầng 1", 4, TrangThaiBan.TRONG)));
        mockMvc.perform(get("/reservations/tables/available").header("Authorization", "Bearer " + receptionistToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].maBan").value("BAN03"));
        mockMvc.perform(get("/reservations/tables/available").header("Authorization", "Bearer " + cashierToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/reservations/bookings/details").header("Authorization", "Bearer " + inventoryToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/reservations/bookings/details").header("Authorization", "Bearer " + cashierToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/reservations/tables")
                        .header("Authorization", "Bearer " + receptionistToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new BanAnDTO("BAN99", "Tầng 1", 4, TrangThaiBan.TRONG))))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/reservations/seat")
                        .header("Authorization", "Bearer " + waiterToken)
                        .param("maKH", "KH01").param("maBan", "BAN03"))
                .andExpect(status().isForbidden());

        // /menu-orders/** -> chỉ WAITER/MANAGER đặt món; CASHIER/RECEPTIONIST/INVENTORY_STAFF bị chặn đặt món; WAITER không thêm được món mới
        DatMonResponseDTO orderRes = DatMonResponseDTO.builder()
                .maKH("KH01").maMon("MON01").soLuong(2)
                .thoiGianGoi(LocalDateTime.now()).trangThai(TrangThaiDatMon.CHO_CHE_BIEN)
                .thanhTien(new BigDecimal("300000")).build();
        when(menuOrderService.placeDishOrder(any())).thenReturn(orderRes);
        when(menuOrderService.updateDishOrderStatus(any(), any(), any(), any())).thenReturn(orderRes);

        mockMvc.perform(post("/menu-orders/orders")
                        .header("Authorization", "Bearer " + waiterToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new DatMonRequestDTO("KH01", "MON01", 2, null))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.trangThai").value("CHO_CHE_BIEN"));
        mockMvc.perform(post("/menu-orders/orders")
                        .header("Authorization", "Bearer " + cashierToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new DatMonRequestDTO("KH01", "MON01", 2, null))))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/menu-orders/orders")
                        .header("Authorization", "Bearer " + receptionistToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new DatMonRequestDTO("KH01", "MON01", 2, null))))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/menu-orders/orders")
                        .header("Authorization", "Bearer " + inventoryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new DatMonRequestDTO("KH01", "MON01", 2, null))))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/menu-orders/menu")
                        .header("Authorization", "Bearer " + waiterToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"maMon\":\"MON99\",\"tenMon\":\"Hack\",\"giaBan\":1000}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/menu-orders/orders/status")
                        .header("Authorization", "Bearer " + inventoryToken)
                        .param("maKH", "KH01")
                        .param("maMon", "MON01")
                        .param("thoiGianGoi", "2026-11-01T11:10:00")
                        .param("status", "DANG_CHE_BIEN"))
                .andExpect(status().isOk());

        // /billing/** -> CASHIER chỉ được thanh toán & xem mã giảm giá, KHÔNG được tạo/xóa voucher hay xem analytics
        when(billingService.getActiveDiscounts()).thenReturn(List.of());
        mockMvc.perform(get("/billing/discounts/active").header("Authorization", "Bearer " + cashierToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/billing/discounts/active").header("Authorization", "Bearer " + waiterToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/billing/discounts")
                        .header("Authorization", "Bearer " + cashierToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"maGiamGia\":\"HACK500\",\"giaTriUuDai\":500000}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/billing/analytics/best-selling-dishes")
                        .header("Authorization", "Bearer " + cashierToken))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("GlobalExceptionHandler ánh xạ đúng lỗi Validation (400), NotFound (404) và Conflict (409)")
    void globalExceptionHandler_mapsDomainErrorsCleanly() throws Exception {
        String receptionistToken = issueTokenForRole("letan1", "NV09", Role.ROLE_RECEPTIONIST);
        String cashierToken = issueTokenForRole("thungan1", "NV08", Role.ROLE_CASHIER);

        // 400 - Sai định dạng SĐT Việt Nam
        KhachHangDTO invalidPhoneCustomer = KhachHangDTO.builder()
                .maKH("KH99").hoVaTen("Khách Test").sdt("12345").build();
        mockMvc.perform(post("/reservations/customers")
                        .header("Authorization", "Bearer " + receptionistToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidPhoneCustomer)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value(1001))
                .andExpect(jsonPath("$.validationErrors.sdt").exists());

        // 404 - Không tìm thấy hóa đơn
        when(billingService.getInvoiceDetail("HD404"))
                .thenThrow(new ResourceNotFoundException("HoaDon", "maHD", "HD404"));
        mockMvc.perform(get("/billing/invoices/HD404")
                        .header("Authorization", "Bearer " + cashierToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode").value(1002));

        // 409 - Hóa đơn đã thanh toán
        when(billingService.processPayment(any()))
                .thenThrow(new BusinessConflictException(ErrorCode.INVALID_PAYMENT_STATE, "Đã thanh toán"));
        mockMvc.perform(post("/billing/payments")
                        .header("Authorization", "Bearer " + cashierToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                ThanhToanRequestDTO.builder()
                                        .maKH("KH01").maHD("HD01")
                                        .phuongThuc(PhuongThucThanhToan.TIEN_MAT).build())))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value(2007));
    }
}
