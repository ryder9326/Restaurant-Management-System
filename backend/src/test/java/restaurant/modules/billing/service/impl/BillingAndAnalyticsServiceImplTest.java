package restaurant.modules.billing.service.impl;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import restaurant.common.exception.BusinessConflictException;
import restaurant.common.exception.ErrorCode;
import restaurant.modules.billing.dto.*;
import restaurant.modules.billing.entity.GiamGia;
import restaurant.modules.billing.entity.HoaDon;
import restaurant.modules.billing.entity.MonAnTrongHoaDon;
import restaurant.modules.billing.entity.ThanhToan;
import restaurant.modules.billing.entity.id.MonAnTrongHoaDonId;
import restaurant.modules.billing.enums.PhuongThucThanhToan;
import restaurant.modules.billing.enums.TrangThaiThanhToan;
import restaurant.modules.billing.mapper.HoaDonMapper;
import restaurant.modules.billing.repository.GiamGiaRepository;
import restaurant.modules.billing.repository.HoaDonRepository;
import restaurant.modules.billing.repository.MonAnTrongHoaDonRepository;
import restaurant.modules.billing.repository.ThanhToanRepository;
import restaurant.modules.menuorder.entity.ThucDon;
import restaurant.modules.menuorder.repository.DatMonRepository;
import restaurant.modules.menuorder.repository.ThucDonRepository;
import restaurant.modules.reservation.entity.DatBan;
import restaurant.modules.reservation.entity.KhachHang;
import restaurant.modules.reservation.repository.DatBanRepository;
import restaurant.modules.reservation.repository.KhachHangRepository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BillingAndAnalyticsServiceImplTest {

    @Mock
    private HoaDonRepository hoaDonRepository;
    @Mock
    private MonAnTrongHoaDonRepository monAnTrongHoaDonRepository;
    @Mock
    private GiamGiaRepository giamGiaRepository;
    @Mock
    private ThanhToanRepository thanhToanRepository;
    @Mock
    private ThucDonRepository thucDonRepository;
    @Mock
    private DatMonRepository datMonRepository;
    @Mock
    private DatBanRepository datBanRepository;
    @Mock
    private KhachHangRepository khachHangRepository;
    @Spy
    private HoaDonMapper hoaDonMapper = new HoaDonMapper();

    @InjectMocks
    private BillingAndAnalyticsServiceImpl billingService;

    @Test
    @DisplayName("Tạo mã giảm giá thành công và chặn mã hết hạn trong quá khứ")
    void createDiscount_validatesExpiry() {
        GiamGiaDTO pastDto = GiamGiaDTO.builder()
                .maGiamGia("GG_OLD")
                .giaTriUuDai(new BigDecimal("20000"))
                .dieuKienApDung("HĐ từ 200000")
                .thoiHan(LocalDateTime.now().minusDays(1))
                .build();
        when(giamGiaRepository.existsById("GG_OLD")).thenReturn(false);

        assertThatThrownBy(() -> billingService.createDiscount(pastDto))
                .isInstanceOf(BusinessConflictException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.EXPIRED_DISCOUNT_VOUCHER);

        GiamGiaDTO validDto = GiamGiaDTO.builder()
                .maGiamGia("GG_NEW")
                .giaTriUuDai(new BigDecimal("50000"))
                .dieuKienApDung("HĐ từ 500000")
                .thoiHan(LocalDateTime.now().plusDays(10))
                .build();
        when(giamGiaRepository.existsById("GG_NEW")).thenReturn(false);
        when(giamGiaRepository.save(any(GiamGia.class))).thenAnswer(inv -> inv.getArgument(0));

        GiamGiaDTO created = billingService.createDiscount(validDto);
        assertThat(created.getMaGiamGia()).isEqualTo("GG_NEW");
    }

    @Test
    @DisplayName("Lập hóa đơn tính đúng tổng tiền sau giảm giá và kiểm tra điều kiện đơn tối thiểu")
    void createInvoice_calculatesNetTotalAndChecksMinOrder() {
        DatBan db = DatBan.builder().maDatBan("DB01").danhSachKhachHang(new HashSet<>()).build();
        ThucDon mon1 = ThucDon.builder().maMon("MON01").tenMon("Phở Bò").giaBan(new BigDecimal("150000")).build();
        ThucDon mon2 = ThucDon.builder().maMon("MON02").tenMon("Cơm Cà Ri").giaBan(new BigDecimal("85000")).build();
        GiamGia gg = GiamGia.builder()
                .maGiamGia("GG01")
                .giaTriUuDai(new BigDecimal("20000"))
                .dieuKienApDung("Giảm cho hóa đơn từ 200000")
                .thoiHan(LocalDateTime.now().plusDays(5))
                .build();

        HoaDonRequestDTO req = HoaDonRequestDTO.builder()
                .maHD("HD99")
                .maDatBanList(Set.of("DB01"))
                .monAnSoLuongMap(Map.of("MON01", 2, "MON02", 1))
                .maGiamGiaList(Set.of("GG01"))
                .build();

        when(hoaDonRepository.existsById("HD99")).thenReturn(false);
        when(datBanRepository.findAllById(Set.of("DB01"))).thenReturn(List.of(db));
        when(thucDonRepository.findById("MON01")).thenReturn(Optional.of(mon1));
        when(thucDonRepository.findById("MON02")).thenReturn(Optional.of(mon2));
        when(giamGiaRepository.findAllById(Set.of("GG01"))).thenReturn(List.of(gg));
        when(hoaDonRepository.save(any(HoaDon.class))).thenAnswer(inv -> inv.getArgument(0));

        // Gross = 150000*2 + 85000 = 385000; Discount = 20000 -> Net = 365000
        HoaDonResponseDTO res = billingService.createInvoice(req);
        assertThat(res.getTongTien()).isEqualByComparingTo("365000");
        assertThat(res.getDanhSachMaGiamGia()).containsExactly("GG01");

        // Nếu chỉ gọi 1 cơm cà ri (85000 < 200000) -> không đủ điều kiện mã GG01
        HoaDonRequestDTO underMinReq = HoaDonRequestDTO.builder()
                .maHD("HD100")
                .maDatBanList(Set.of("DB01"))
                .monAnSoLuongMap(Map.of("MON02", 1))
                .maGiamGiaList(Set.of("GG01"))
                .build();
        when(hoaDonRepository.existsById("HD100")).thenReturn(false);

        assertThatThrownBy(() -> billingService.createInvoice(underMinReq))
                .isInstanceOf(BusinessConflictException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.EXPIRED_DISCOUNT_VOUCHER);
    }

    @Test
    @DisplayName("Thanh toán thành công với khóa bi quan, áp dụng thêm mã giảm giá và ghi nhận sudunggiamgia")
    void processPayment_success_withExtraDiscountAndOwnershipCheck() {
        KhachHang kh = KhachHang.builder()
                .maKH("KH01")
                .hoVaTen("Nguyễn Văn A")
                .maGiamGiaDaDung(new HashSet<>())
                .build();
        DatBan db = DatBan.builder()
                .maDatBan("DB01")
                .danhSachKhachHang(new HashSet<>(Set.of(kh)))
                .build();
        ThucDon mon = ThucDon.builder().maMon("MON01").tenMon("Phở Bò").giaBan(new BigDecimal("300000")).build();
        GiamGia extraVoucher = GiamGia.builder()
                .maGiamGia("GG02")
                .giaTriUuDai(new BigDecimal("50000"))
                .dieuKienApDung("Đơn từ 500000")
                .thoiHan(LocalDateTime.now().plusDays(10))
                .build();

        HoaDon hoaDon = HoaDon.builder()
                .maHD("HD01")
                .tongTien(new BigDecimal("600000"))
                .danhSachDatBan(new HashSet<>(Set.of(db)))
                .danhSachGiamGia(new HashSet<>())
                .chiTietMonAn(new HashSet<>())
                .build();
        hoaDon.getChiTietMonAn().add(MonAnTrongHoaDon.builder()
                .id(new MonAnTrongHoaDonId("HD01", "MON01"))
                .hoaDon(hoaDon)
                .thucDon(mon)
                .soLuong(2)
                .build());

        when(hoaDonRepository.findDetailByMaHDForUpdate("HD01")).thenReturn(Optional.of(hoaDon));
        when(khachHangRepository.findById("KH01")).thenReturn(Optional.of(kh));
        when(thanhToanRepository.existsByHoaDon_MaHDAndTrangThai("HD01", TrangThaiThanhToan.DA_THANH_TOAN))
                .thenReturn(false);
        when(giamGiaRepository.findAllById(Set.of("GG02"))).thenReturn(List.of(extraVoucher));
        when(hoaDonRepository.save(any(HoaDon.class))).thenAnswer(inv -> inv.getArgument(0));
        when(thanhToanRepository.save(any(ThanhToan.class))).thenAnswer(inv -> inv.getArgument(0));

        ThanhToanResponseDTO receipt = billingService.processPayment(
                ThanhToanRequestDTO.builder()
                        .maKH("KH01")
                        .maHD("HD01")
                        .phuongThuc(PhuongThucThanhToan.CHUYEN_KHOAN)
                        .maGiamGiaApDung(Set.of("GG02"))
                        .build()
        );

        assertThat(receipt.getTrangThai()).isEqualTo(TrangThaiThanhToan.DA_THANH_TOAN);
        assertThat(receipt.getTongTienThanhToan()).isEqualByComparingTo("550000");
        assertThat(receipt.getTongTienGiamGia()).isEqualByComparingTo("50000");
        assertThat(kh.getMaGiamGiaDaDung()).contains(extraVoucher);
    }

    @Test
    @DisplayName("Chặn thanh toán trùng, khách không phải chủ phiếu đặt bàn, hoặc dùng lại mã giảm giá")
    void processPayment_conflicts_throwExpectedExceptions() {
        KhachHang owner = KhachHang.builder().maKH("KH01").hoVaTen("Chủ bàn").maGiamGiaDaDung(new HashSet<>()).build();
        KhachHang stranger = KhachHang.builder().maKH("KH02").hoVaTen("Khách lạ").maGiamGiaDaDung(new HashSet<>()).build();
        DatBan db = DatBan.builder().maDatBan("DB01").danhSachKhachHang(new HashSet<>(Set.of(owner))).build();
        GiamGia usedVoucher = GiamGia.builder().maGiamGia("GG01").giaTriUuDai(new BigDecimal("20000")).build();
        owner.getMaGiamGiaDaDung().add(usedVoucher);

        HoaDon hoaDon = HoaDon.builder()
                .maHD("HD01")
                .tongTien(new BigDecimal("300000"))
                .danhSachDatBan(new HashSet<>(Set.of(db)))
                .danhSachGiamGia(new HashSet<>(Set.of(usedVoucher)))
                .chiTietMonAn(new HashSet<>())
                .build();

        when(hoaDonRepository.findDetailByMaHDForUpdate("HD01")).thenReturn(Optional.of(hoaDon));

        // 1. Đã thanh toán rồi
        when(khachHangRepository.findById("KH01")).thenReturn(Optional.of(owner));
        when(thanhToanRepository.existsByHoaDon_MaHDAndTrangThai("HD01", TrangThaiThanhToan.DA_THANH_TOAN))
                .thenReturn(true);
        assertThatThrownBy(() -> billingService.processPayment(
                new ThanhToanRequestDTO("KH01", "HD01", PhuongThucThanhToan.TIEN_MAT, Set.of())))
                .isInstanceOf(BusinessConflictException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.INVALID_PAYMENT_STATE);

        // 2. Khách không thuộc phiếu đặt bàn
        when(thanhToanRepository.existsByHoaDon_MaHDAndTrangThai("HD01", TrangThaiThanhToan.DA_THANH_TOAN))
                .thenReturn(false);
        when(khachHangRepository.findById("KH02")).thenReturn(Optional.of(stranger));
        assertThatThrownBy(() -> billingService.processPayment(
                new ThanhToanRequestDTO("KH02", "HD01", PhuongThucThanhToan.TIEN_MAT, Set.of())))
                .isInstanceOf(BusinessConflictException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.INVALID_PAYMENT_STATE);

        // 3. Khách đã dùng mã giảm giá trước đó (chưa có ThanhToan CHO_THANH_TOAN)
        when(thanhToanRepository.findById(any())).thenReturn(Optional.empty());
        assertThatThrownBy(() -> billingService.processPayment(
                new ThanhToanRequestDTO("KH01", "HD01", PhuongThucThanhToan.TIEN_MAT, Set.of())))
                .isInstanceOf(BusinessConflictException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.EXPIRED_DISCOUNT_VOUCHER);
    }

    @Test
    @DisplayName("Phân tích đúng điều kiện giảm giá tiếng Việt ('từ 200k', 'từ 1 triệu') và tất toán hóa đơn CHO_THANH_TOAN")
    void discountConditionParsing_andCompletingPendingPayment() {
        DatBan db = DatBan.builder().maDatBan("DB01").danhSachKhachHang(new HashSet<>()).build();
        ThucDon mon = ThucDon.builder().maMon("MON01").tenMon("Phở Bò").giaBan(new BigDecimal("150000")).build();
        GiamGia ggSeed = GiamGia.builder()
                .maGiamGia("GG01")
                .giaTriUuDai(new BigDecimal("20000"))
                .dieuKienApDung("Giảm 20k cho hóa đơn từ 200k")
                .thoiHan(LocalDateTime.now().plusDays(10))
                .build();
        GiamGia ggTrieu = GiamGia.builder()
                .maGiamGia("GG03")
                .giaTriUuDai(new BigDecimal("100000"))
                .dieuKienApDung("Giảm 100k cho hóa đơn từ 1 triệu")
                .thoiHan(LocalDateTime.now().plusDays(10))
                .build();

        // 150k < 200k -> bị từ chối (trước đây parse sai thành 20200 nên cho qua!)
        HoaDonRequestDTO under200k = HoaDonRequestDTO.builder()
                .maHD("HD_LOW")
                .maDatBanList(Set.of("DB01"))
                .monAnSoLuongMap(Map.of("MON01", 1))
                .maGiamGiaList(Set.of("GG01"))
                .build();
        when(hoaDonRepository.existsById("HD_LOW")).thenReturn(false);
        when(datBanRepository.findAllById(Set.of("DB01"))).thenReturn(List.of(db));
        when(thucDonRepository.findById("MON01")).thenReturn(Optional.of(mon));
        when(giamGiaRepository.findAllById(Set.of("GG01"))).thenReturn(List.of(ggSeed));

        assertThatThrownBy(() -> billingService.createInvoice(under200k))
                .isInstanceOf(BusinessConflictException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.EXPIRED_DISCOUNT_VOUCHER);

        // 450k < 1 triệu -> bị từ chối (trước đây parse sai thành 1001!)
        HoaDonRequestDTO under1M = HoaDonRequestDTO.builder()
                .maHD("HD_UNDER1M")
                .maDatBanList(Set.of("DB01"))
                .monAnSoLuongMap(Map.of("MON01", 3))
                .maGiamGiaList(Set.of("GG03"))
                .build();
        when(hoaDonRepository.existsById("HD_UNDER1M")).thenReturn(false);
        when(giamGiaRepository.findAllById(Set.of("GG03"))).thenReturn(List.of(ggTrieu));

        assertThatThrownBy(() -> billingService.createInvoice(under1M))
                .isInstanceOf(BusinessConflictException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.EXPIRED_DISCOUNT_VOUCHER);

        // Tất toán giao dịch CHO_THANH_TOAN sẵn có (như HD07 trong seed.sql)
        KhachHang kh07 = KhachHang.builder()
                .maKH("KH07").hoVaTen("Đặng Thu Thảo")
                .maGiamGiaDaDung(new HashSet<>(Set.of(ggSeed)))
                .build();
        DatBan db07 = DatBan.builder().maDatBan("DB07").danhSachKhachHang(new HashSet<>(Set.of(kh07))).build();
        HoaDon hd07 = HoaDon.builder()
                .maHD("HD07").tongTien(new BigDecimal("255000"))
                .danhSachDatBan(new HashSet<>(Set.of(db07)))
                .danhSachGiamGia(new HashSet<>(Set.of(ggSeed)))
                .chiTietMonAn(new HashSet<>())
                .build();
        ThanhToan pendingPayment = ThanhToan.builder()
                .khachHang(kh07).hoaDon(hd07)
                .phuongThuc(PhuongThucThanhToan.CHUYEN_KHOAN)
                .giamGia(new BigDecimal("20000"))
                .trangThai(TrangThaiThanhToan.CHO_THANH_TOAN)
                .build();

        when(hoaDonRepository.findDetailByMaHDForUpdate("HD07")).thenReturn(Optional.of(hd07));
        when(khachHangRepository.findById("KH07")).thenReturn(Optional.of(kh07));
        when(thanhToanRepository.existsByHoaDon_MaHDAndTrangThai("HD07", TrangThaiThanhToan.DA_THANH_TOAN))
                .thenReturn(false);
        when(thanhToanRepository.findById(any())).thenReturn(Optional.of(pendingPayment));
        when(thanhToanRepository.save(any(ThanhToan.class))).thenAnswer(inv -> inv.getArgument(0));

        ThanhToanResponseDTO settled = billingService.processPayment(
                new ThanhToanRequestDTO("KH07", "HD07", PhuongThucThanhToan.TIEN_MAT, Set.of()));
        assertThat(settled.getTrangThai()).isEqualTo(TrangThaiThanhToan.DA_THANH_TOAN);
        assertThat(settled.getPhuongThuc()).isEqualTo(PhuongThucThanhToan.TIEN_MAT);
    }
}
