package restaurant.modules.reservation.service.impl;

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
import restaurant.modules.reservation.dto.BanAnDTO;
import restaurant.modules.reservation.dto.DatBanRequestDTO;
import restaurant.modules.reservation.dto.KhachHangDTO;
import restaurant.modules.reservation.entity.BanAn;
import restaurant.modules.reservation.entity.DatBan;
import restaurant.modules.reservation.entity.KhachHang;
import restaurant.modules.reservation.enums.TrangThaiBan;
import restaurant.modules.reservation.mapper.ReservationMapper;
import restaurant.modules.reservation.repository.BanAnRepository;
import restaurant.modules.reservation.repository.CustomerSequenceGenerator;
import restaurant.modules.reservation.repository.DatBanRepository;
import restaurant.modules.reservation.repository.KhachHangRepository;

import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ReservationServiceImplTest {

    @Mock
    private KhachHangRepository khachHangRepository;
    @Mock
    private BanAnRepository banAnRepository;
    @Mock
    private DatBanRepository datBanRepository;
    @Mock
    private CustomerSequenceGenerator customerSequenceGenerator;
    @Spy
    private ReservationMapper reservationMapper = new ReservationMapper();

    @InjectMocks
    private ReservationServiceImpl reservationService;

    @Test
    @DisplayName("Đăng ký khách hàng thành công và chặn trùng MaKH hoặc SDT")
    void registerCustomer_validationAndSuccess() {
        KhachHangDTO dto = KhachHangDTO.builder()
                .maKH("KH09")
                .hoVaTen("Nguyễn Minh An")
                .sdt("0909123456")
                .ghiChu("Khách mới")
                .build();

        when(khachHangRepository.existsById("KH09")).thenReturn(false);
        when(khachHangRepository.existsBySdt("0909123456")).thenReturn(false);
        when(khachHangRepository.save(any(KhachHang.class))).thenAnswer(inv -> inv.getArgument(0));

        KhachHangDTO created = reservationService.registerCustomer(dto);
        assertThat(created.getMaKH()).isEqualTo("KH09");

        when(khachHangRepository.existsById("KH09")).thenReturn(true);
        assertThatThrownBy(() -> reservationService.registerCustomer(dto))
                .isInstanceOf(BusinessConflictException.class);

        when(khachHangRepository.existsById("KH09")).thenReturn(false);
        when(khachHangRepository.existsBySdt("0909123456")).thenReturn(true);
        assertThatThrownBy(() -> reservationService.registerCustomer(dto))
                .isInstanceOf(BusinessConflictException.class);
    }

    @Test
    @DisplayName("Tra cứu bàn trống theo khu vực hoặc toàn nhà hàng")
    void getAvailableTablesByArea_filtersProperly() {
        BanAn t1 = BanAn.builder().maBan("BAN03").khuVuc("Tầng 1").sucChua(4).trangThaiSuDung(TrangThaiBan.TRONG).build();
        BanAn t2 = BanAn.builder().maBan("BAN08").khuVuc("Phòng VIP").sucChua(12).trangThaiSuDung(TrangThaiBan.TRONG).build();

        when(banAnRepository.findByKhuVucAndTrangThaiSuDung("Tầng 1", TrangThaiBan.TRONG)).thenReturn(List.of(t1));
        when(banAnRepository.findByTrangThaiSuDung(TrangThaiBan.TRONG)).thenReturn(List.of(t1, t2));

        List<BanAnDTO> floor1 = reservationService.getAvailableTablesByArea("Tầng 1");
        List<BanAnDTO> all = reservationService.getAvailableTablesByArea(null);

        assertThat(floor1).hasSize(1).extracting(BanAnDTO::getMaBan).containsExactly("BAN03");
        assertThat(all).hasSize(2);
    }

    @Test
    @DisplayName("Đặt bàn thành công khi bàn trống, đủ chỗ và không trùng khung giờ ±2h")
    void createReservation_success_updatesTableToReserved() {
        KhachHang kh = KhachHang.builder().maKH("KH01").hoVaTen("Nguyễn Văn A").build();
        BanAn ban = BanAn.builder().maBan("BAN03").khuVuc("Tầng 1").sucChua(4).trangThaiSuDung(TrangThaiBan.TRONG).build();
        LocalDateTime time = LocalDateTime.now().plusDays(1);

        DatBanRequestDTO req = DatBanRequestDTO.builder()
                .maDatBan("DB99")
                .maKH("KH01")
                .maBan("BAN03")
                .thoiGianDat(time)
                .soLuongKhach(4)
                .ghiChu("Gần cửa sổ")
                .build();

        when(datBanRepository.existsById("DB99")).thenReturn(false);
        when(khachHangRepository.findById("KH01")).thenReturn(Optional.of(kh));
        when(banAnRepository.findByIdForUpdate("BAN03")).thenReturn(Optional.of(ban));
        when(datBanRepository.existsOverlappingReservation(eq("BAN03"), eq(time.minusHours(2)), eq(time.plusHours(2))))
                .thenReturn(false);
        when(datBanRepository.save(any(DatBan.class))).thenAnswer(inv -> inv.getArgument(0));

        DatBanRequestDTO result = reservationService.createReservation(req);

        assertThat(result.getMaDatBan()).isEqualTo("DB99");
        assertThat(ban.getTrangThaiSuDung()).isEqualTo(TrangThaiBan.DA_DAT_TRUOC);
        verify(banAnRepository).save(ban);
    }

    @Test
    @DisplayName("Đặt bàn thất bại khi bàn bảo trì, quá sức chứa hoặc trùng khung giờ ±2h")
    void createReservation_conflicts_throwBusinessConflict() {
        KhachHang kh = KhachHang.builder().maKH("KH01").hoVaTen("Nguyễn Văn A").build();
        LocalDateTime time = LocalDateTime.now().plusDays(1);

        DatBanRequestDTO req = DatBanRequestDTO.builder()
                .maDatBan("DB100")
                .maKH("KH01")
                .maBan("BAN03")
                .thoiGianDat(time)
                .soLuongKhach(6)
                .build();

        when(datBanRepository.existsById("DB100")).thenReturn(false);
        when(khachHangRepository.findById("KH01")).thenReturn(Optional.of(kh));

        BanAn maintenanceTable = BanAn.builder().maBan("BAN03").sucChua(4).trangThaiSuDung(TrangThaiBan.BAO_TRI).build();
        when(banAnRepository.findByIdForUpdate("BAN03")).thenReturn(Optional.of(maintenanceTable));
        assertThatThrownBy(() -> reservationService.createReservation(req))
                .isInstanceOf(BusinessConflictException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.TABLE_NOT_AVAILABLE);

        BanAn smallTable = BanAn.builder().maBan("BAN03").sucChua(4).trangThaiSuDung(TrangThaiBan.TRONG).build();
        when(banAnRepository.findByIdForUpdate("BAN03")).thenReturn(Optional.of(smallTable));
        assertThatThrownBy(() -> reservationService.createReservation(req))
                .isInstanceOf(BusinessConflictException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.TABLE_CAPACITY_EXCEEDED);

        req.setSoLuongKhach(2);
        when(datBanRepository.existsOverlappingReservation(eq("BAN03"), any(), any())).thenReturn(true);
        assertThatThrownBy(() -> reservationService.createReservation(req))
                .isInstanceOf(BusinessConflictException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.TABLE_NOT_AVAILABLE);
    }

    @Test
    @DisplayName("Xếp khách ngồi bàn và giải phóng bàn cập nhật đúng quan hệ ngoi và trạng thái bàn")
    void seatAndReleaseTable_lifecycle() {
        KhachHang kh = KhachHang.builder()
                .maKH("KH01")
                .hoVaTen("Nguyễn Văn A")
                .banDangNgoi(new HashSet<>())
                .build();
        BanAn ban = BanAn.builder()
                .maBan("BAN03")
                .sucChua(4)
                .trangThaiSuDung(TrangThaiBan.DA_DAT_TRUOC)
                .khachHangDangNgoi(new HashSet<>())
                .build();

        when(khachHangRepository.findById("KH01")).thenReturn(Optional.of(kh));
        when(banAnRepository.findByIdForUpdate("BAN03")).thenReturn(Optional.of(ban));

        reservationService.seatCustomerAtTable("KH01", "BAN03");

        assertThat(ban.getTrangThaiSuDung()).isEqualTo(TrangThaiBan.DANG_PHUC_VU);
        assertThat(kh.getBanDangNgoi()).contains(ban);

        // Chặn xếp khách mới vào bàn đang phục vụ
        assertThatThrownBy(() -> reservationService.seatCustomerAtTable("KH01", "BAN03"))
                .isInstanceOf(BusinessConflictException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.TABLE_NOT_AVAILABLE);

        // Giải phóng bàn
        ban.getKhachHangDangNgoi().add(kh);
        reservationService.releaseTable("BAN03");

        assertThat(ban.getTrangThaiSuDung()).isEqualTo(TrangThaiBan.TRONG);
        assertThat(kh.getBanDangNgoi()).doesNotContain(ban);
    }

    @Test
    @DisplayName("Hủy phiếu đặt bàn chuyển trạng thái Đã hủy và giải phóng bàn nếu không còn lịch chờ khác")
    void cancelReservation_marksCancelledAndFreesTable() {
        BanAn ban = BanAn.builder()
                .maBan("BAN03")
                .sucChua(4)
                .trangThaiSuDung(TrangThaiBan.DA_DAT_TRUOC)
                .build();
        DatBan booking = DatBan.builder()
                .maDatBan("DB99")
                .banAn(ban)
                .trangThai("Đang chờ")
                .build();

        when(datBanRepository.findById("DB99")).thenReturn(Optional.of(booking));
        when(datBanRepository.findByBanAn_MaBanAndTrangThai("BAN03", "Đang chờ"))
                .thenReturn(List.of(booking));

        reservationService.cancelReservation("DB99");

        assertThat(booking.getTrangThai()).isEqualTo("Đã hủy");
        assertThat(ban.getTrangThaiSuDung()).isEqualTo(TrangThaiBan.TRONG);
        verify(datBanRepository).save(booking);
        verify(banAnRepository).save(ban);
    }

    @Test
    @DisplayName("Tra cứu khách hàng theo SĐT không tồn tại ném ResourceNotFoundException")
    void getCustomerByPhone_notFound_throws() {
        when(khachHangRepository.findBySdt("0999999999")).thenReturn(Optional.empty());
        assertThatThrownBy(() -> reservationService.getCustomerByPhone("0999999999"))
                .isInstanceOf(ResourceNotFoundException.class);
    }
}
