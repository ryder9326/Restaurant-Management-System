package restaurant.modules.reservation.service.impl;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import restaurant.common.exception.BusinessConflictException;
import restaurant.common.exception.ErrorCode;
import restaurant.common.exception.ResourceNotFoundException;
import restaurant.common.response.PageResponse;
import restaurant.modules.reservation.dto.*;
import restaurant.modules.reservation.entity.BanAn;
import restaurant.modules.reservation.entity.DatBan;
import restaurant.modules.reservation.entity.KhachHang;
import restaurant.modules.reservation.enums.TrangThaiBan;
import restaurant.modules.reservation.mapper.ReservationMapper;
import restaurant.modules.reservation.repository.BanAnRepository;
import restaurant.modules.reservation.repository.CustomerSequenceGenerator;
import restaurant.modules.reservation.repository.DatBanRepository;
import restaurant.modules.reservation.repository.KhachHangRepository;
import restaurant.modules.reservation.service.ReservationService;
import org.springframework.data.domain.Sort;

import java.util.HashSet;
import java.util.List;

/**
 * Lớp triển khai toàn bộ nghiệp vụ của phân hệ Khách hàng, Bàn ăn & Đặt bàn.
 * Kết nối với {@code KhachHangRepository}, {@code BanAnRepository}, {@code DatBanRepository}
 * và {@code ReservationMapper} để quản lý hồ sơ khách hàng, kiểm tra sức chứa/khung giờ trống khi đặt bàn,
 * cập nhật quan hệ {@code ngoi} và điều phối trạng thái bàn ăn.
 */
@Service
@RequiredArgsConstructor
public class ReservationServiceImpl implements ReservationService {

    private static final int RESERVATION_BUFFER_HOURS = 2;
    private static final String BOOKING_STATUS_PENDING = "Đang chờ";
    private static final String BOOKING_STATUS_CHECKED_IN = "Đã nhận bàn";
    private static final String BOOKING_STATUS_CANCELLED = "Đã hủy";

    private final KhachHangRepository khachHangRepository;
    private final BanAnRepository banAnRepository;
    private final DatBanRepository datBanRepository;
    private final CustomerSequenceGenerator customerSequenceGenerator;
    private final ReservationMapper reservationMapper;

    /**
     * Đăng ký mới thông tin khách hàng vào bảng {@code khachhang}; nếu {@code maKH} bỏ trống
     * thì tự cấp mã tăng dần từ bảng AUTO_INCREMENT {@code khachhang_seq} trong MySQL ({@code KH09}, {@code KH10}...).
     */
    @Override
    @Transactional
    public KhachHangDTO registerCustomer(KhachHangDTO dto) {
        String resolvedCode = StringUtils.hasText(dto.getMaKH())
                ? dto.getMaKH().trim().toUpperCase()
                : nextUniqueCustomerCode();
        String cleanedPhone = StringUtils.hasText(dto.getSdt()) ? dto.getSdt().trim() : null;

        if (cleanedPhone == null) {
            throw new BusinessConflictException(ErrorCode.VALIDATION_ERROR, "Số điện thoại khách hàng không được để trống");
        }
        if (khachHangRepository.existsById(resolvedCode)) {
            throw new BusinessConflictException("Mã khách hàng '" + resolvedCode + "' đã tồn tại");
        }
        if (khachHangRepository.existsBySdt(cleanedPhone)) {
            throw new BusinessConflictException("Số điện thoại '" + cleanedPhone + "' đã được đăng ký");
        }

        KhachHangDTO normalized = KhachHangDTO.builder()
                .maKH(resolvedCode)
                .hoVaTen(dto.getHoVaTen().trim())
                .sdt(cleanedPhone)
                .ghiChu(StringUtils.hasText(dto.getGhiChu()) ? dto.getGhiChu().trim() : null)
                .build();

        KhachHang saved = khachHangRepository.save(reservationMapper.toEntity(normalized));
        return reservationMapper.toDTO(saved);
    }

    @Override
    @Transactional
    public KhachHangDTO updateCustomer(String maKH, KhachHangDTO dto) {
        KhachHang existing = khachHangRepository.findById(maKH)
                .orElseThrow(() -> new ResourceNotFoundException("KhachHang", "maKH", maKH));

        String cleanedPhone = StringUtils.hasText(dto.getSdt()) ? dto.getSdt().trim() : null;
        if (cleanedPhone == null) {
            throw new BusinessConflictException(ErrorCode.VALIDATION_ERROR, "Số điện thoại khách hàng không được để trống");
        }
        if (khachHangRepository.existsBySdtAndMaKHNot(cleanedPhone, maKH)) {
            throw new BusinessConflictException("Số điện thoại '" + cleanedPhone + "' đã được đăng ký cho khách hàng khác");
        }

        existing.setHoVaTen(dto.getHoVaTen().trim());
        existing.setSdt(cleanedPhone);
        existing.setGhiChu(StringUtils.hasText(dto.getGhiChu()) ? dto.getGhiChu().trim() : null);

        return reservationMapper.toDTO(khachHangRepository.save(existing));
    }

    @Override
    @Transactional(readOnly = true)
    public KhachHangDTO getCustomerByPhone(String sdt) {
        KhachHang khachHang = khachHangRepository.findBySdt(sdt)
                .orElseThrow(() -> new ResourceNotFoundException("KhachHang", "sdt", sdt));
        return reservationMapper.toDTO(khachHang);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<KhachHangDTO> getAllCustomers(Pageable pageable) {
        Page<KhachHangDTO> page = khachHangRepository.findAll(pageable).map(reservationMapper::toDTO);
        return PageResponse.fromPage(page);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<CustomerSummaryDTO> getCustomerSummaries(String keyword, Pageable pageable) {
        String safeKeyword = keyword != null ? keyword.trim() : null;
        Page<CustomerSummaryDTO> page = khachHangRepository.searchByKeyword(safeKeyword, pageable)
                .map(kh -> CustomerSummaryDTO.builder()
                        .maKH(kh.getMaKH())
                        .hoVaTen(kh.getHoVaTen())
                        .sdt(kh.getSdt())
                        .ghiChu(kh.getGhiChu())
                        .soHoaDonDaThanhToan(khachHangRepository.countPaidInvoicesByMaKH(kh.getMaKH()))
                        .tongChiTieu(khachHangRepository.sumTotalSpentByMaKH(kh.getMaKH()))
                        .soLuotDatBan(khachHangRepository.countReservationsByMaKH(kh.getMaKH()))
                        .maGiamGiaDaDung(khachHangRepository.findUsedDiscountCodesByMaKH(kh.getMaKH()))
                        .build());
        return PageResponse.fromPage(page);
    }

    private String nextUniqueCustomerCode() {
        String candidate = customerSequenceGenerator.nextCustomerCode();
        while (khachHangRepository.existsById(candidate)) {
            candidate = customerSequenceGenerator.nextCustomerCode();
        }
        return candidate;
    }

    @Override
    @Transactional
    public BanAnDTO createTable(BanAnDTO dto) {
        if (banAnRepository.existsById(dto.getMaBan())) {
            throw new BusinessConflictException("Mã bàn '" + dto.getMaBan() + "' đã tồn tại");
        }
        BanAn saved = banAnRepository.save(reservationMapper.toEntity(dto));
        return reservationMapper.toDTO(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public List<BanAnDTO> getAllTables() {
        return banAnRepository.findAll(Sort.by("maBan").ascending())
                .stream()
                .map(this::toTableDTOWithSeatedCustomer)
                .toList();
    }

    private BanAnDTO toTableDTOWithSeatedCustomer(BanAn banAn) {
        BanAnDTO dto = reservationMapper.toDTO(banAn);
        if (banAn.getTrangThaiSuDung() == TrangThaiBan.DANG_PHUC_VU
                && banAn.getKhachHangDangNgoi() != null
                && !banAn.getKhachHangDangNgoi().isEmpty()) {
            KhachHang seated = banAn.getKhachHangDangNgoi().stream()
                    .min(java.util.Comparator.comparing(KhachHang::getMaKH))
                    .orElse(null);
            if (seated != null) {
                dto.setMaKHangNgoi(seated.getMaKH());
                dto.setTenKHangNgoi(seated.getHoVaTen());
                dto.setSdtKHangNgoi(seated.getSdt());
            }
        }
        return dto;
    }

    @Override
    @Transactional(readOnly = true)
    public List<BanAnDTO> getAvailableTablesByArea(String khuVuc) {
        List<BanAn> tables = StringUtils.hasText(khuVuc)
                ? banAnRepository.findByKhuVucAndTrangThaiSuDung(khuVuc, TrangThaiBan.TRONG)
                : banAnRepository.findByTrangThaiSuDung(TrangThaiBan.TRONG);
        return tables.stream().map(reservationMapper::toDTO).toList();
    }

    @Override
    @Transactional
    public BanAnDTO updateTableStatus(String maBan, TrangThaiBan status) {
        BanAn banAn = banAnRepository.findById(maBan)
                .orElseThrow(() -> new ResourceNotFoundException("BanAn", "maBan", maBan));
        if ((status == TrangThaiBan.TRONG || status == TrangThaiBan.BAO_TRI)
                && banAn.getKhachHangDangNgoi() != null
                && !banAn.getKhachHangDangNgoi().isEmpty()) {
            for (KhachHang khachHang : new HashSet<>(banAn.getKhachHangDangNgoi())) {
                khachHang.getBanDangNgoi().remove(banAn);
                khachHangRepository.save(khachHang);
            }
        }
        banAn.setTrangThaiSuDung(status);
        return toTableDTOWithSeatedCustomer(banAnRepository.save(banAn));
    }

    /**
     * Khởi tạo phiếu đặt bàn trước ({@code DatBan}): kiểm tra bàn không ở trạng thái bảo trì,
     * đối chiếu số lượng khách không vượt quá sức chứa của bàn, kiểm tra không trùng lịch đặt
     * trong khoảng +/- 2 giờ và chuyển trạng thái bàn sang {@code DA_DAT_TRUOC} nếu bàn đang trống.
     */
    @Override
    @Transactional
    public DatBanRequestDTO createReservation(DatBanRequestDTO dto) {
        if (datBanRepository.existsById(dto.getMaDatBan())) {
            throw new BusinessConflictException("Mã đặt bàn '" + dto.getMaDatBan() + "' đã tồn tại");
        }

        KhachHang khachHang = khachHangRepository.findById(dto.getMaKH())
                .orElseThrow(() -> new ResourceNotFoundException("KhachHang", "maKH", dto.getMaKH()));
        BanAn banAn = banAnRepository.findByIdForUpdate(dto.getMaBan())
                .orElseThrow(() -> new ResourceNotFoundException("BanAn", "maBan", dto.getMaBan()));

        if (banAn.getTrangThaiSuDung() == TrangThaiBan.BAO_TRI) {
            throw new BusinessConflictException(
                    ErrorCode.TABLE_NOT_AVAILABLE,
                    "Bàn '" + banAn.getMaBan() + "' hiện đang bảo trì, không thể đặt trước"
            );
        }

        if (dto.getSoLuongKhach() > banAn.getSucChua()) {
            throw new BusinessConflictException(
                    ErrorCode.TABLE_CAPACITY_EXCEEDED,
                    String.format("Số lượng khách (%d) vượt quá sức chứa tối đa (%d) của bàn %s",
                            dto.getSoLuongKhach(), banAn.getSucChua(), banAn.getMaBan())
            );
        }

        boolean isOverlapping = datBanRepository.existsOverlappingReservation(
                banAn.getMaBan(),
                dto.getThoiGianDat().minusHours(RESERVATION_BUFFER_HOURS),
                dto.getThoiGianDat().plusHours(RESERVATION_BUFFER_HOURS)
        );
        if (isOverlapping) {
            throw new BusinessConflictException(
                    ErrorCode.TABLE_NOT_AVAILABLE,
                    "Bàn '" + banAn.getMaBan() + "' đã có lịch đặt trong khung giờ này"
            );
        }

        DatBan datBan = DatBan.builder()
                .maDatBan(dto.getMaDatBan())
                .danhSachKhachHang(new HashSet<>(List.of(khachHang)))
                .banAn(banAn)
                .trangThai(BOOKING_STATUS_PENDING)
                .thoiGianDat(dto.getThoiGianDat())
                .soLuongKhach(dto.getSoLuongKhach())
                .ghiChu(dto.getGhiChu())
                .build();

        if (banAn.getTrangThaiSuDung() == TrangThaiBan.TRONG) {
            banAn.setTrangThaiSuDung(TrangThaiBan.DA_DAT_TRUOC);
            banAnRepository.save(banAn);
        }

        DatBan saved = datBanRepository.save(datBan);
        return reservationMapper.toDTO(saved);
    }

    @Override
    @Transactional
    public void cancelReservation(String maDatBan) {
        DatBan datBan = datBanRepository.findById(maDatBan)
                .orElseThrow(() -> new ResourceNotFoundException("DatBan", "maDatBan", maDatBan));

        if (BOOKING_STATUS_CANCELLED.equals(datBan.getTrangThai())) {
            return;
        }
        if (BOOKING_STATUS_CHECKED_IN.equals(datBan.getTrangThai())) {
            throw new BusinessConflictException(
                    ErrorCode.TABLE_NOT_AVAILABLE,
                    "Phiếu đặt bàn '" + maDatBan + "' đã nhận bàn, không thể hủy"
            );
        }

        datBan.setTrangThai(BOOKING_STATUS_CANCELLED);
        datBanRepository.save(datBan);

        BanAn banAn = datBan.getBanAn();
        if (banAn != null && banAn.getTrangThaiSuDung() == TrangThaiBan.DA_DAT_TRUOC) {
            List<DatBan> remainingPending = datBanRepository.findByBanAn_MaBanAndTrangThai(
                    banAn.getMaBan(), BOOKING_STATUS_PENDING);
            boolean hasOtherActive = remainingPending.stream()
                    .anyMatch(b -> !b.getMaDatBan().equals(maDatBan));
            if (!hasOtherActive) {
                banAn.setTrangThaiSuDung(TrangThaiBan.TRONG);
                banAnRepository.save(banAn);
            }
        }
    }

    /**
     * Xếp khách hàng vào ngồi bàn thực tế: xác minh bàn không đang bảo trì hoặc đang có nhóm khách khác
     * phục vụ, ghi nhận liên kết vào bảng trung gian {@code ngoi} và chuyển bàn sang {@code DANG_PHUC_VU}.
     */
    @Override
    @Transactional
    public void seatCustomerAtTable(String maKH, String maBan) {
        KhachHang khachHang = khachHangRepository.findById(maKH)
                .orElseThrow(() -> new ResourceNotFoundException("KhachHang", "maKH", maKH));
        BanAn banAn = banAnRepository.findByIdForUpdate(maBan)
                .orElseThrow(() -> new ResourceNotFoundException("BanAn", "maBan", maBan));

        if (banAn.getTrangThaiSuDung() == TrangThaiBan.BAO_TRI
                || banAn.getTrangThaiSuDung() == TrangThaiBan.DANG_PHUC_VU) {
            throw new BusinessConflictException(
                    ErrorCode.TABLE_NOT_AVAILABLE,
                    "Bàn '" + maBan + "' hiện không sẵn sàng để xếp khách"
            );
        }

        khachHang.getBanDangNgoi().add(banAn);
        banAn.setTrangThaiSuDung(TrangThaiBan.DANG_PHUC_VU);

        List<DatBan> pendingBookings = datBanRepository.findByBanAn_MaBanAndTrangThai(
                maBan, BOOKING_STATUS_PENDING);
        if (pendingBookings != null && !pendingBookings.isEmpty()) {
            for (DatBan pending : pendingBookings) {
                pending.setTrangThai(BOOKING_STATUS_CHECKED_IN);
            }
            datBanRepository.saveAll(pendingBookings);
        }

        khachHangRepository.save(khachHang);
        banAnRepository.save(banAn);
    }

    /**
     * Giải phóng bàn ăn sau khi khách dùng bữa xong: xóa toàn bộ liên kết khách ngồi tại bàn
     * trong bảng {@code ngoi} và đặt lại trạng thái bàn về {@code TRONG}.
     */
    @Override
    @Transactional
    public void releaseTable(String maBan) {
        BanAn banAn = banAnRepository.findByIdForUpdate(maBan)
                .orElseThrow(() -> new ResourceNotFoundException("BanAn", "maBan", maBan));

        for (KhachHang khachHang : new HashSet<>(banAn.getKhachHangDangNgoi())) {
            khachHang.getBanDangNgoi().remove(banAn);
            khachHangRepository.save(khachHang);
        }

        banAn.setTrangThaiSuDung(TrangThaiBan.TRONG);
        banAnRepository.save(banAn);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ReservationDetailProjection> getReservationDetails() {
        return datBanRepository.findAllReservationDetails();
    }

    @Override
    @Transactional(readOnly = true)
    public List<AreaReservationCountProjection> countReservationsByArea() {
        return banAnRepository.countReservationsByArea();
    }
}
