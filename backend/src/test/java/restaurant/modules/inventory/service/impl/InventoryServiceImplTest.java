package restaurant.modules.inventory.service.impl;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import restaurant.common.exception.BusinessConflictException;
import restaurant.common.exception.ErrorCode;
import restaurant.modules.hr.entity.NhanVien;
import restaurant.modules.hr.enums.TrangThaiLamViec;
import restaurant.modules.hr.repository.NhanVienRepository;
import restaurant.modules.inventory.dto.CoSoVatChatDTO;
import restaurant.modules.inventory.dto.NguyenLieuDTO;
import restaurant.modules.inventory.entity.CoSoVatChat;
import restaurant.modules.inventory.entity.NguyenLieu;
import restaurant.modules.inventory.mapper.InventoryMapper;
import restaurant.modules.inventory.repository.CoSoVatChatRepository;
import restaurant.modules.inventory.repository.NguyenLieuRepository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class InventoryServiceImplTest {

    @Mock
    private CoSoVatChatRepository csvcRepository;
    @Mock
    private NguyenLieuRepository nguyenLieuRepository;
    @Mock
    private NhanVienRepository nhanVienRepository;
    @Spy
    private InventoryMapper inventoryMapper = new InventoryMapper();

    @InjectMocks
    private InventoryServiceImpl inventoryService;

    @Test
    @DisplayName("Tạo cơ sở vật chất, cập nhật tình trạng và bổ sung nhà cung cấp")
    void facilityLifecycle_success() {
        NhanVien manager = NhanVien.builder()
                .maNV("NV01")
                .hoVaTen("Nguyễn Văn Hùng")
                .trangThaiLamViec(TrangThaiLamViec.DANG_LAM_VIEC)
                .build();
        CoSoVatChatDTO dto = CoSoVatChatDTO.builder()
                .maTaiSan("TS99")
                .tenTaiSan("Tủ mát Coca")
                .tinhTrang("Hoạt động tốt")
                .maNVQuanLy("NV01")
                .danhSachNhaCungCap(new HashSet<>(Set.of("NCC A")))
                .build();

        when(csvcRepository.existsById("TS99")).thenReturn(false);
        when(nhanVienRepository.findById("NV01")).thenReturn(Optional.of(manager));
        when(csvcRepository.save(any(CoSoVatChat.class))).thenAnswer(inv -> inv.getArgument(0));

        CoSoVatChatDTO created = inventoryService.createFacility(dto);
        assertThat(created.getMaTaiSan()).isEqualTo("TS99");
        assertThat(created.getTenNVQuanLy()).isEqualTo("Nguyễn Văn Hùng");

        CoSoVatChat entity = CoSoVatChat.builder()
                .maTaiSan("TS99")
                .tenTaiSan("Tủ mát Coca")
                .tinhTrang("Hoạt động tốt")
                .nhaCungCap(new HashSet<>(Set.of("NCC A")))
                .build();
        when(csvcRepository.findById("TS99")).thenReturn(Optional.of(entity));

        CoSoVatChatDTO updated = inventoryService.updateFacilityStatus("TS99", "Đang bảo trì");
        assertThat(updated.getTinhTrang()).isEqualTo("Đang bảo trì");

        CoSoVatChatDTO withSupplier = inventoryService.addFacilitySupplier("TS99", "  NCC B ");
        assertThat(withSupplier.getDanhSachNhaCungCap()).containsExactlyInAnyOrder("NCC A", "NCC B");
    }

    @Test
    @DisplayName("Tạo nguyên liệu chặn lô quá hạn và nhân viên quản lý nghỉ việc")
    void createIngredient_validatesExpiryAndManager() {
        NguyenLieuDTO expired = NguyenLieuDTO.builder()
                .maNguyenLieu("NL99")
                .tenNguyenLieu("Cá hồi")
                .donViTinh("Kg")
                .luongTon(new BigDecimal("5.00"))
                .hanSuDung(LocalDate.now().minusDays(1))
                .build();

        when(nguyenLieuRepository.existsById("NL99")).thenReturn(false);
        assertThatThrownBy(() -> inventoryService.createIngredient(expired))
                .isInstanceOf(BusinessConflictException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.INGREDIENT_EXPIRED);

        NhanVien inactive = NhanVien.builder().maNV("NV10").trangThaiLamViec(TrangThaiLamViec.DA_NGHI_VIEC).build();
        when(nhanVienRepository.findById("NV10")).thenReturn(Optional.of(inactive));

        NguyenLieuDTO validExpiryBadMgr = NguyenLieuDTO.builder()
                .maNguyenLieu("NL99")
                .tenNguyenLieu("Cá hồi")
                .donViTinh("Kg")
                .luongTon(new BigDecimal("5.00"))
                .hanSuDung(LocalDate.now().plusDays(5))
                .maNVQuanLy("NV10")
                .build();
        assertThatThrownBy(() -> inventoryService.createIngredient(validExpiryBadMgr))
                .isInstanceOf(BusinessConflictException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.VALIDATION_ERROR);
    }

    @Test
    @DisplayName("Nhập kho cộng dồn chính xác và chặn nhập khi số lượng <= 0 hoặc lô đã hết hạn")
    void importIngredientStock_successAndValidation() {
        NguyenLieu valid = NguyenLieu.builder()
                .maNguyenLieu("NL01")
                .tenNguyenLieu("Thịt bò Kobe")
                .donViTinh("Kg")
                .luongTon(new BigDecimal("10.00"))
                .hanSuDung(LocalDate.now().plusDays(7))
                .nhaCungCap(new HashSet<>())
                .build();
        when(nguyenLieuRepository.findById("NL01")).thenReturn(Optional.of(valid));
        when(nguyenLieuRepository.save(any(NguyenLieu.class))).thenAnswer(inv -> inv.getArgument(0));

        NguyenLieuDTO afterImport = inventoryService.importIngredientStock("NL01", new BigDecimal("5.50"));
        assertThat(afterImport.getLuongTon()).isEqualByComparingTo("15.50");

        assertThatThrownBy(() -> inventoryService.importIngredientStock("NL01", BigDecimal.ZERO))
                .isInstanceOf(BusinessConflictException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.VALIDATION_ERROR);

        valid.setHanSuDung(LocalDate.now().minusDays(2));
        assertThatThrownBy(() -> inventoryService.importIngredientStock("NL01", new BigDecimal("2.00")))
                .isInstanceOf(BusinessConflictException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.INGREDIENT_EXPIRED);
    }

    @Test
    @DisplayName("Cập nhật thông tin và hạn sử dụng nguyên liệu thành công")
    void updateIngredient_success() {
        NguyenLieu existing = NguyenLieu.builder()
                .maNguyenLieu("NL01")
                .tenNguyenLieu("Thịt bò Kobe")
                .donViTinh("Kg")
                .luongTon(new BigDecimal("10.00"))
                .hanSuDung(LocalDate.now().minusDays(1))
                .nhaCungCap(new HashSet<>())
                .build();
        when(nguyenLieuRepository.findById("NL01")).thenReturn(Optional.of(existing));
        when(nguyenLieuRepository.save(any(NguyenLieu.class))).thenAnswer(inv -> inv.getArgument(0));

        NguyenLieuDTO updateDto = NguyenLieuDTO.builder()
                .maNguyenLieu("NL01")
                .tenNguyenLieu("Thịt bò Kobe A5")
                .donViTinh("Kg")
                .luongTon(new BigDecimal("20.00"))
                .hanSuDung(LocalDate.now().plusDays(30))
                .danhSachNhaCungCap(new HashSet<>(Set.of("Gofood")))
                .build();

        NguyenLieuDTO updated = inventoryService.updateIngredient("NL01", updateDto);
        assertThat(updated.getTenNguyenLieu()).isEqualTo("Thịt bò Kobe A5");
        assertThat(updated.getLuongTon()).isEqualByComparingTo("20.00");
        assertThat(updated.getDanhSachNhaCungCap()).containsExactly("Gofood");
    }
}
