package restaurant.modules.menuorder.service.impl;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import restaurant.common.exception.BusinessConflictException;
import restaurant.common.exception.ErrorCode;
import restaurant.common.exception.ResourceNotFoundException;
import restaurant.modules.billing.repository.MonAnTrongHoaDonRepository;
import restaurant.modules.inventory.entity.NguyenLieu;
import restaurant.modules.inventory.repository.NguyenLieuRepository;
import restaurant.modules.menuorder.dto.DatMonRequestDTO;
import restaurant.modules.menuorder.dto.DatMonResponseDTO;
import restaurant.modules.menuorder.dto.ThucDonDTO;
import restaurant.modules.menuorder.entity.DatMon;
import restaurant.modules.menuorder.entity.ThucDon;
import restaurant.modules.menuorder.entity.id.DatMonId;
import restaurant.modules.menuorder.enums.TrangThaiDatMon;
import restaurant.modules.menuorder.mapper.MenuOrderMapper;
import restaurant.modules.menuorder.repository.DatMonRepository;
import restaurant.modules.menuorder.repository.ThucDonRepository;
import restaurant.modules.reservation.entity.KhachHang;
import restaurant.modules.reservation.repository.KhachHangRepository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class MenuOrderServiceImplTest {

    @Mock
    private ThucDonRepository thucDonRepository;
    @Mock
    private DatMonRepository datMonRepository;
    @Mock
    private MonAnTrongHoaDonRepository monAnTrongHoaDonRepository;
    @Mock
    private KhachHangRepository khachHangRepository;
    @Mock
    private NguyenLieuRepository nguyenLieuRepository;
    @Spy
    private MenuOrderMapper menuOrderMapper = new MenuOrderMapper();

    @InjectMocks
    private MenuOrderServiceImpl menuOrderService;

    @Test
    @DisplayName("Tạo món mới ánh xạ nguyên liệu thành công và chặn mã nguyên liệu không tồn tại")
    void createMenuItem_resolvesIngredients() {
        NguyenLieu nl = NguyenLieu.builder().maNguyenLieu("NL01").tenNguyenLieu("Thịt bò Kobe").build();
        ThucDonDTO dto = ThucDonDTO.builder()
                .maMon("MON99")
                .tenMon("Bít tết Kobe")
                .giaBan(new BigDecimal("450000"))
                .maNguyenLieuList(Set.of("NL01"))
                .build();

        when(thucDonRepository.existsById("MON99")).thenReturn(false);
        when(nguyenLieuRepository.findAllById(Set.of("NL01"))).thenReturn(List.of(nl));
        when(thucDonRepository.save(any(ThucDon.class))).thenAnswer(inv -> inv.getArgument(0));

        ThucDonDTO saved = menuOrderService.createMenuItem(dto);
        assertThat(saved.getMaMon()).isEqualTo("MON99");
        assertThat(saved.getTrangThaiMon()).isEqualTo("Đang bán");
        assertThat(saved.getMaNguyenLieuList()).containsExactly("NL01");

        ThucDonDTO badDto = ThucDonDTO.builder()
                .maMon("MON100")
                .tenMon("Món lỗi")
                .giaBan(new BigDecimal("50000"))
                .maNguyenLieuList(Set.of("NL01", "NL_MISSING"))
                .build();
        when(thucDonRepository.existsById("MON100")).thenReturn(false);
        when(nguyenLieuRepository.findAllById(Set.of("NL01", "NL_MISSING"))).thenReturn(List.of(nl));

        assertThatThrownBy(() -> menuOrderService.createMenuItem(badDto))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    @DisplayName("Gọi món khấu trừ tồn kho nguyên tử và tự cộng +1 giây nếu trùng mốc ThoiGianGoi")
    void placeDishOrder_deductsStockAtomicallyAndAvoidsTimestampCollision() {
        KhachHang kh = KhachHang.builder().maKH("KH01").hoVaTen("Nguyễn Văn A").build();
        NguyenLieu nl = NguyenLieu.builder().maNguyenLieu("NL01").tenNguyenLieu("Thịt bò Kobe").build();
        ThucDon mon = ThucDon.builder()
                .maMon("MON01")
                .tenMon("Phở Bò Kobe")
                .giaBan(new BigDecimal("150000"))
                .danhSachNguyenLieu(Set.of(nl))
                .build();

        when(khachHangRepository.findById("KH01")).thenReturn(Optional.of(kh));
        when(thucDonRepository.findById("MON01")).thenReturn(Optional.of(mon));
        when(nguyenLieuRepository.deductStockAtomically(eq("NL01"), eq(BigDecimal.valueOf(2)), any(LocalDate.class)))
                .thenReturn(1);
        // Lần kiểm tra ID đầu tiên giả lập bị trùng giây, lần thứ 2 không trùng
        when(datMonRepository.existsById(any(DatMonId.class))).thenReturn(true, false);
        when(datMonRepository.save(any(DatMon.class))).thenAnswer(inv -> inv.getArgument(0));

        DatMonResponseDTO res = menuOrderService.placeDishOrder(
                new DatMonRequestDTO("KH01", "MON01", 2, "Không hành"));

        assertThat(res.getTrangThai()).isEqualTo(TrangThaiDatMon.CHO_CHE_BIEN);
        assertThat(res.getThanhTien()).isEqualByComparingTo("300000");
        verify(datMonRepository, times(2)).existsById(any(DatMonId.class));
        verify(nguyenLieuRepository).deductStockAtomically(eq("NL01"), eq(BigDecimal.valueOf(2)), any(LocalDate.class));
    }

    @Test
    @DisplayName("Gọi món thất bại khi nguyên liệu thiếu tồn kho hoặc quá hạn sử dụng")
    void placeDishOrder_insufficientOrExpiredStock_throwsConflict() {
        KhachHang kh = KhachHang.builder().maKH("KH01").hoVaTen("Nguyễn Văn A").build();
        NguyenLieu nl = NguyenLieu.builder().maNguyenLieu("NL01").tenNguyenLieu("Thịt bò Kobe").build();
        ThucDon mon = ThucDon.builder()
                .maMon("MON01")
                .tenMon("Phở Bò Kobe")
                .giaBan(new BigDecimal("150000"))
                .danhSachNguyenLieu(Set.of(nl))
                .build();

        when(khachHangRepository.findById("KH01")).thenReturn(Optional.of(kh));
        when(thucDonRepository.findById("MON01")).thenReturn(Optional.of(mon));
        when(nguyenLieuRepository.deductStockAtomically(eq("NL01"), eq(BigDecimal.valueOf(50)), any(LocalDate.class)))
                .thenReturn(0);

        assertThatThrownBy(() -> menuOrderService.placeDishOrder(
                new DatMonRequestDTO("KH01", "MON01", 50, null)))
                .isInstanceOf(BusinessConflictException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.INSUFFICIENT_INGREDIENT_STOCK);
        verify(datMonRepository, never()).save(any());
    }

    @Test
    @DisplayName("Hủy món đang CHO_CHE_BIEN tự động hoàn trả tồn kho; chặn hủy khi đang nấu hoặc đã phục vụ")
    void updateDishOrderStatus_transitionsAndStockRestore() {
        LocalDateTime orderTime = LocalDateTime.of(2026, 11, 1, 11, 10, 0);
        DatMonId orderId = new DatMonId("KH01", "MON01", orderTime);
        KhachHang kh = KhachHang.builder().maKH("KH01").hoVaTen("Nguyễn Văn A").build();
        NguyenLieu nl = NguyenLieu.builder().maNguyenLieu("NL01").tenNguyenLieu("Thịt bò Kobe").build();
        ThucDon mon = ThucDon.builder()
                .maMon("MON01")
                .tenMon("Phở Bò Kobe")
                .giaBan(new BigDecimal("150000"))
                .danhSachNguyenLieu(Set.of(nl))
                .build();

        DatMon pendingOrder = DatMon.builder()
                .id(orderId)
                .khachHang(kh)
                .thucDon(mon)
                .soLuong(3)
                .trangThai(TrangThaiDatMon.CHO_CHE_BIEN)
                .build();

        when(datMonRepository.findById(orderId)).thenReturn(Optional.of(pendingOrder));
        when(datMonRepository.save(any(DatMon.class))).thenAnswer(inv -> inv.getArgument(0));

        DatMonResponseDTO cancelled = menuOrderService.updateDishOrderStatus(
                "KH01", "MON01", orderTime, TrangThaiDatMon.DA_HUY);
        assertThat(cancelled.getTrangThai()).isEqualTo(TrangThaiDatMon.DA_HUY);
        verify(nguyenLieuRepository).restoreStockAtomically("NL01", BigDecimal.valueOf(3));

        // Đã hủy không thể đổi trạng thái tiếp
        assertThatThrownBy(() -> menuOrderService.updateDishOrderStatus(
                "KH01", "MON01", orderTime, TrangThaiDatMon.DANG_CHE_BIEN))
                .isInstanceOf(BusinessConflictException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.INVALID_ORDER_STATUS);

        // Đang chế biến không thể hủy
        pendingOrder.setTrangThai(TrangThaiDatMon.DANG_CHE_BIEN);
        assertThatThrownBy(() -> menuOrderService.updateDishOrderStatus(
                "KH01", "MON01", orderTime, TrangThaiDatMon.DA_HUY))
                .isInstanceOf(BusinessConflictException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.INVALID_ORDER_STATUS);

        // Đang chế biến không thể chuyển ngược về chờ chế biến (tránh lách guard hủy món hoàn kho)
        assertThatThrownBy(() -> menuOrderService.updateDishOrderStatus(
                "KH01", "MON01", orderTime, TrangThaiDatMon.CHO_CHE_BIEN))
                .isInstanceOf(BusinessConflictException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.INVALID_ORDER_STATUS);

        // Chờ chế biến không thể nhảy thẳng sang đã phục vụ
        pendingOrder.setTrangThai(TrangThaiDatMon.CHO_CHE_BIEN);
        assertThatThrownBy(() -> menuOrderService.updateDishOrderStatus(
                "KH01", "MON01", orderTime, TrangThaiDatMon.DA_PHUC_VU))
                .isInstanceOf(BusinessConflictException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.INVALID_ORDER_STATUS);

        // Đã thanh toán thì khóa mọi thay đổi trạng thái
        pendingOrder.setDaThanhToan(true);
        assertThatThrownBy(() -> menuOrderService.updateDishOrderStatus(
                "KH01", "MON01", orderTime, TrangThaiDatMon.DANG_CHE_BIEN))
                .isInstanceOf(BusinessConflictException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.INVALID_ORDER_STATUS);
    }

    @Test
    @DisplayName("Cập nhật TrangThaiMon khi sửa món và chặn gọi món đang hết/ngừng bán")
    void updateMenuItemStatus_andRejectUnavailableDishOrder() {
        ThucDon existing = ThucDon.builder()
                .maMon("MON01")
                .tenMon("Phở Bò Kobe")
                .giaBan(new BigDecimal("150000"))
                .trangThaiMon("Đang bán")
                .danhSachNguyenLieu(Set.of())
                .build();
        when(thucDonRepository.findById("MON01")).thenReturn(Optional.of(existing));
        when(thucDonRepository.save(any(ThucDon.class))).thenAnswer(inv -> inv.getArgument(0));

        ThucDonDTO updated = menuOrderService.updateMenuItem("MON01", ThucDonDTO.builder()
                .maMon("MON01")
                .tenMon("Phở Bò Kobe")
                .giaBan(new BigDecimal("160000"))
                .trangThaiMon("Hết món")
                .build());
        assertThat(updated.getTrangThaiMon()).isEqualTo("Hết món");

        KhachHang kh = KhachHang.builder().maKH("KH01").hoVaTen("Nguyễn Văn A").build();
        when(khachHangRepository.findById("KH01")).thenReturn(Optional.of(kh));
        assertThatThrownBy(() -> menuOrderService.placeDishOrder(
                new DatMonRequestDTO("KH01", "MON01", 1, null)))
                .isInstanceOf(BusinessConflictException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.INSUFFICIENT_INGREDIENT_STOCK);
    }
}
