package restaurant.modules.billing.service.impl;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import restaurant.common.exception.BusinessConflictException;
import restaurant.common.exception.ErrorCode;
import restaurant.common.exception.ResourceNotFoundException;
import restaurant.modules.billing.dto.*;
import restaurant.modules.billing.entity.GiamGia;
import restaurant.modules.billing.entity.HoaDon;
import restaurant.modules.billing.entity.MonAnTrongHoaDon;
import restaurant.modules.billing.entity.ThanhToan;
import restaurant.modules.billing.entity.id.MonAnTrongHoaDonId;
import restaurant.modules.billing.entity.id.ThanhToanId;
import restaurant.modules.billing.enums.TrangThaiThanhToan;
import restaurant.modules.billing.mapper.HoaDonMapper;
import restaurant.modules.billing.repository.GiamGiaRepository;
import restaurant.modules.billing.repository.HoaDonRepository;
import restaurant.modules.billing.repository.MonAnTrongHoaDonRepository;
import restaurant.modules.billing.repository.ThanhToanRepository;
import restaurant.modules.billing.service.BillingAndAnalyticsService;
import restaurant.modules.menuorder.entity.DatMon;
import restaurant.modules.menuorder.entity.ThucDon;
import restaurant.modules.menuorder.enums.TrangThaiDatMon;
import restaurant.modules.menuorder.repository.DatMonRepository;
import restaurant.modules.menuorder.repository.ThucDonRepository;
import restaurant.modules.reservation.entity.DatBan;
import restaurant.modules.reservation.entity.KhachHang;
import restaurant.modules.reservation.repository.DatBanRepository;
import restaurant.modules.reservation.repository.KhachHangRepository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Lớp triển khai toàn bộ nghiệp vụ của phân hệ Hóa đơn, Giảm giá, Thanh toán & Thống kê Doanh thu.
 * Kết nối với {@code HoaDonRepository}, {@code MonAnTrongHoaDonRepository}, {@code GiamGiaRepository},
 * {@code ThanhToanRepository}, {@code ThucDonRepository}, {@code DatBanRepository},
 * {@code KhachHangRepository} và {@code HoaDonMapper} để tính toán giá trị hóa đơn, kiểm soát hiệu lực
 * mã ưu đãi, ghi nhận giao dịch thanh toán và cung cấp dữ liệu báo cáo kinh doanh.
 */
@Service
@RequiredArgsConstructor
public class BillingAndAnalyticsServiceImpl implements BillingAndAnalyticsService {

    private static final Pattern MIN_ORDER_PATTERN = Pattern.compile(
            "(?:hđ\\s*từ|hóa\\s*đơn\\s*từ|đơn\\s*từ|tối\\s*thiểu)\\s*([\\d.,]+)\\s*(triệu|tr|nghìn|ngàn|k|đ|vnd)?",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE
    );

    private final HoaDonRepository hoaDonRepository;
    private final MonAnTrongHoaDonRepository monAnTrongHoaDonRepository;
    private final GiamGiaRepository giamGiaRepository;
    private final ThanhToanRepository thanhToanRepository;
    private final ThucDonRepository thucDonRepository;
    private final DatMonRepository datMonRepository;
    private final DatBanRepository datBanRepository;
    private final KhachHangRepository khachHangRepository;
    private final HoaDonMapper hoaDonMapper;

    /**
     * Khởi tạo mới mã giảm giá vào bảng {@code giamgia}: kiểm tra trùng khóa chính {@code MaGiamGia}
     * và đảm bảo thời hạn hiệu lực không nằm trong quá khứ.
     */
    @Override
    @Transactional
    public GiamGiaDTO createDiscount(GiamGiaDTO dto) {
        String normalizedCode = dto.getMaGiamGia().trim().toUpperCase(Locale.ROOT);
        dto.setMaGiamGia(normalizedCode);
        if (giamGiaRepository.existsById(normalizedCode)) {
            throw new BusinessConflictException("Mã giảm giá '" + normalizedCode + "' đã tồn tại");
        }
        if (dto.getThoiHan() != null && dto.getThoiHan().isBefore(LocalDateTime.now())) {
            throw new BusinessConflictException(
                    ErrorCode.EXPIRED_DISCOUNT_VOUCHER,
                    "Thời hạn mã giảm giá không được nhỏ hơn ngày hiện tại"
            );
        }

        GiamGia saved = giamGiaRepository.save(hoaDonMapper.toEntity(dto));
        GiamGiaDTO res = hoaDonMapper.toDTO(saved);
        res.setSoLuotDaDung(0L);
        return res;
    }

    @Override
    @Transactional(readOnly = true)
    public List<GiamGiaDTO> getAllDiscounts() {
        return giamGiaRepository.findAll().stream()
                .map(entity -> {
                    GiamGiaDTO dto = hoaDonMapper.toDTO(entity);
                    dto.setSoLuotDaDung(giamGiaRepository.countUsageByCode(entity.getMaGiamGia()));
                    return dto;
                })
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<GiamGiaDTO> getActiveDiscounts() {
        return giamGiaRepository.findByThoiHanGreaterThanEqual(LocalDateTime.now()).stream()
                .map(entity -> {
                    GiamGiaDTO dto = hoaDonMapper.toDTO(entity);
                    dto.setSoLuotDaDung(giamGiaRepository.countUsageByCode(entity.getMaGiamGia()));
                    return dto;
                })
                .toList();
    }

    @Override
    @Transactional
    public void deleteDiscount(String code) {
        GiamGia discount = giamGiaRepository.findById(code)
                .orElseThrow(() ->
                        new ResourceNotFoundException("GiamGia", "maGiamGia", code));

        if (!discount.getHoaDonApDung().isEmpty()
                || !discount.getKhachHangSuDung().isEmpty()) {
            throw new BusinessConflictException(
                    "Không thể xóa mã giảm giá đã được sử dụng"
            );
        }

        giamGiaRepository.delete(discount);
    }

    /**
     * Lập hóa đơn mới ({@code HoaDon}) từ các đặt bàn và món ăn, kiểm tra điều kiện giá trị đơn tối thiểu
     * của các mã giảm giá trước khi khấu trừ.
     */
    @Override
    @Transactional
    public HoaDonResponseDTO createInvoice(HoaDonRequestDTO dto) {
        if (hoaDonRepository.existsById(dto.getMaHD())) {
            throw new BusinessConflictException("Mã hóa đơn '" + dto.getMaHD() + "' đã tồn tại");
        }

        Set<DatBan> datBanSet = resolveReservations(dto.getMaDatBanList());

        HoaDon hoaDon = HoaDon.builder()
                .maHD(dto.getMaHD())
                .tongTien(BigDecimal.ZERO)
                .danhSachDatBan(datBanSet)
                .build();

        BigDecimal grossAmount = BigDecimal.ZERO;
        Set<MonAnTrongHoaDon> lineItems = new HashSet<>();

        for (Map.Entry<String, Integer> entry : dto.getMonAnSoLuongMap().entrySet()) {
            String maMon = entry.getKey();
            Integer quantity = entry.getValue();
            if (quantity == null || quantity <= 0) {
                throw new BusinessConflictException(
                        ErrorCode.VALIDATION_ERROR,
                        "Số lượng của món '" + maMon + "' phải lớn hơn 0"
                );
            }

            ThucDon thucDon = thucDonRepository.findById(maMon)
                    .orElseThrow(() -> new ResourceNotFoundException("ThucDon", "maMon", maMon));

            BigDecimal lineTotal = thucDon.getGiaBan().multiply(BigDecimal.valueOf(quantity));
            grossAmount = grossAmount.add(lineTotal);

            MonAnTrongHoaDon lineItem = MonAnTrongHoaDon.builder()
                    .id(new MonAnTrongHoaDonId(hoaDon.getMaHD(), thucDon.getMaMon()))
                    .hoaDon(hoaDon)
                    .thucDon(thucDon)
                    .soLuong(quantity)
                    .build();
            lineItems.add(lineItem);
        }

        Set<GiamGia> validDiscounts = resolveAndValidateDiscounts(dto.getMaGiamGiaList(), grossAmount, null);

        BigDecimal totalDiscount = validDiscounts.stream()
                .map(GiamGia::getGiaTriUuDai)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal netBeforeVat = grossAmount.subtract(totalDiscount).max(BigDecimal.ZERO);
        BigDecimal safeVatRate = (dto.getVatRate() != null && dto.getVatRate().compareTo(BigDecimal.ZERO) > 0)
                ? dto.getVatRate()
                : BigDecimal.ZERO;
        BigDecimal vatAmount = netBeforeVat.multiply(safeVatRate).setScale(0, java.math.RoundingMode.HALF_UP);
        BigDecimal grandTotal = netBeforeVat.add(vatAmount);
        hoaDon.setTienVat(vatAmount);
        hoaDon.setTongTien(grandTotal);
        hoaDon.setDanhSachGiamGia(validDiscounts);
        hoaDon.setChiTietMonAn(lineItems);

        HoaDon saved = hoaDonRepository.save(hoaDon);
        return hoaDonMapper.toHoaDonResponseDTO(saved);
    }

    @Override
    @Transactional
    public ThanhToanResponseDTO checkout(CheckoutRequestDTO dto) {
        HoaDonRequestDTO invoiceReq = HoaDonRequestDTO.builder()
                .maHD(dto.getMaHD())
                .maDatBanList(dto.getMaDatBanList())
                .monAnSoLuongMap(dto.getMonAnSoLuongMap())
                .maGiamGiaList(dto.getMaGiamGiaList())
                .vatRate(dto.getVatRate() != null ? dto.getVatRate() : BigDecimal.ZERO)
                .build();
        createInvoice(invoiceReq);

        ThanhToanRequestDTO paymentReq = ThanhToanRequestDTO.builder()
                .maKH(dto.getMaKH())
                .maHD(dto.getMaHD())
                .phuongThuc(dto.getPhuongThuc())
                .maGiamGiaApDung(new HashSet<>())
                .build();
        ThanhToanResponseDTO receipt = processPayment(paymentReq);

        // Đánh dấu toàn bộ lượt gọi món chưa thanh toán của khách (và bàn nếu có) là đã tất toán trong DB
        List<DatMon> unpaidItems = (dto.getMaBan() != null && !dto.getMaBan().isBlank())
                ? datMonRepository.findByKhachHang_MaKHAndMaBanAndDaThanhToanFalseAndTrangThaiNot(
                        dto.getMaKH(), dto.getMaBan().trim(), TrangThaiDatMon.DA_HUY)
                : datMonRepository.findByKhachHang_MaKHAndDaThanhToanFalseAndTrangThaiNot(
                        dto.getMaKH(), TrangThaiDatMon.DA_HUY);
        if (unpaidItems != null && !unpaidItems.isEmpty()) {
            for (DatMon item : unpaidItems) {
                item.setDaThanhToan(true);
                item.setMaHD(dto.getMaHD());
                if (item.getTrangThai() != TrangThaiDatMon.DA_HUY) {
                    item.setTrangThai(TrangThaiDatMon.DA_PHUC_VU);
                }
            }
            datMonRepository.saveAll(unpaidItems);
        }

        return receipt;
    }

    /**
     * Xử lý giao dịch thanh toán đồng bộ bằng khóa bi quan ({@code findDetailByMaHDForUpdate}):
     * chặn tuyệt đối 2 yêu cầu đồng thời thanh toán cùng một hóa đơn, xác thực khách hàng thanh toán
     * phải khớp với khách đặt bàn của hóa đơn, kiểm tra lịch sử sử dụng mã giảm giá ({@code sudunggiamgia})
     * và điều kiện đơn hàng tối thiểu trước khi tất toán.
     */
    @Override
    @Transactional
    public ThanhToanResponseDTO processPayment(ThanhToanRequestDTO dto) {
        HoaDon hoaDon = hoaDonRepository.findDetailByMaHDForUpdate(dto.getMaHD())
                .orElseThrow(() -> new ResourceNotFoundException("HoaDon", "maHD", dto.getMaHD()));
        KhachHang khachHang = khachHangRepository.findById(dto.getMaKH())
                .orElseThrow(() -> new ResourceNotFoundException("KhachHang", "maKH", dto.getMaKH()));

        if (thanhToanRepository.existsByHoaDon_MaHDAndTrangThai(
                hoaDon.getMaHD(), TrangThaiThanhToan.DA_THANH_TOAN)) {
            throw new BusinessConflictException(
                    ErrorCode.INVALID_PAYMENT_STATE,
                    "Hóa đơn '" + hoaDon.getMaHD() + "' đã được thanh toán hoàn tất"
            );
        }

        validateCustomerInvoiceOwnership(khachHang, hoaDon);

        ThanhToanId paymentId = new ThanhToanId(khachHang.getMaKH(), hoaDon.getMaHD());
        ThanhToan existingPendingPayment = thanhToanRepository.findById(paymentId).orElse(null);

        BigDecimal grossAmount = calculateGrossAmount(hoaDon);
        Set<GiamGia> existingDiscounts = hoaDon.getDanhSachGiamGia();
        if (existingPendingPayment == null) {
            for (GiamGia existingDiscount : existingDiscounts) {
                validateCustomerHasNotUsedVoucher(khachHang, existingDiscount);
            }
        }

        Set<GiamGia> extraDiscounts = resolveAndValidateDiscounts(dto.getMaGiamGiaApDung(), grossAmount, khachHang);
        BigDecimal extraDiscountAmount = BigDecimal.ZERO;

        for (GiamGia discount : extraDiscounts) {
            if (hoaDon.getDanhSachGiamGia().add(discount)) {
                extraDiscountAmount = extraDiscountAmount.add(discount.getGiaTriUuDai());
            }
        }

        if (extraDiscountAmount.compareTo(BigDecimal.ZERO) > 0) {
            BigDecimal updatedTotal = hoaDon.getTongTien().subtract(extraDiscountAmount).max(BigDecimal.ZERO);
            hoaDon.setTongTien(updatedTotal);
            hoaDonRepository.save(hoaDon);
        }

        if (!hoaDon.getDanhSachGiamGia().isEmpty()) {
            khachHang.getMaGiamGiaDaDung().addAll(hoaDon.getDanhSachGiamGia());
            khachHangRepository.save(khachHang);
        }

        BigDecimal totalDiscountValue = hoaDon.getDanhSachGiamGia().stream()
                .map(GiamGia::getGiaTriUuDai)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        ThanhToan thanhToan = existingPendingPayment != null
                ? existingPendingPayment
                : ThanhToan.builder()
                .id(paymentId)
                .khachHang(khachHang)
                .hoaDon(hoaDon)
                .build();
        thanhToan.setPhuongThuc(dto.getPhuongThuc());
        thanhToan.setGiamGia(totalDiscountValue);
        thanhToan.setTrangThai(TrangThaiThanhToan.DA_THANH_TOAN);

        ThanhToan savedPayment = thanhToanRepository.save(thanhToan);
        return hoaDonMapper.toThanhToanResponseDTO(savedPayment);
    }

    private void validateCustomerInvoiceOwnership(KhachHang khachHang, HoaDon hoaDon) {
        if (hoaDon.getDanhSachDatBan() == null || hoaDon.getDanhSachDatBan().isEmpty()) {
            return;
        }
        boolean isOwner = hoaDon.getDanhSachDatBan().stream()
                .anyMatch(db -> db.getDanhSachKhachHang().stream()
                        .anyMatch(customer -> customer.getMaKH().equals(khachHang.getMaKH())));
        if (!isOwner) {
            throw new BusinessConflictException(
                    ErrorCode.INVALID_PAYMENT_STATE,
                    "Khách hàng '" + khachHang.getMaKH() + "' không thuộc phiếu đặt bàn của hóa đơn này"
            );
        }
    }

    private BigDecimal calculateGrossAmount(HoaDon hoaDon) {
        return hoaDon.getChiTietMonAn().stream()
                .map(item -> {
                    return item.getThucDon().getGiaBan().multiply(BigDecimal.valueOf(item.getSoLuong()));
                })
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private Set<GiamGia> resolveAndValidateDiscounts(
            Set<String> discountIds,
            BigDecimal grossAmount,
            KhachHang khachHang) {
        if (discountIds == null || discountIds.isEmpty()) {
            return new HashSet<>();
        }
        List<GiamGia> discounts = giamGiaRepository.findAllById(discountIds);
        if (discounts.size() != discountIds.size()) {
            throw new ResourceNotFoundException("Một hoặc nhiều mã giảm giá không tồn tại");
        }

        LocalDateTime now = LocalDateTime.now();
        for (GiamGia discount : discounts) {
            if (discount.getThoiHan() != null && discount.getThoiHan().isBefore(now)) {
                throw new BusinessConflictException(
                        ErrorCode.EXPIRED_DISCOUNT_VOUCHER,
                        "Mã giảm giá '" + discount.getMaGiamGia() + "' đã hết hạn sử dụng"
                );
            }
            validateDiscountMinimumOrderCondition(discount, grossAmount);
            if (khachHang != null) {
                validateCustomerHasNotUsedVoucher(khachHang, discount);
            }
        }
        return new HashSet<>(discounts);
    }

    private void validateCustomerHasNotUsedVoucher(KhachHang khachHang, GiamGia discount) {
        boolean alreadyUsed = khachHang.getMaGiamGiaDaDung().stream()
                .anyMatch(used -> used.getMaGiamGia().equals(discount.getMaGiamGia()));
        if (alreadyUsed) {
            throw new BusinessConflictException(
                    ErrorCode.EXPIRED_DISCOUNT_VOUCHER,
                    "Khách hàng đã sử dụng mã giảm giá '" + discount.getMaGiamGia() + "' trước đó"
            );
        }
    }

    private void validateDiscountMinimumOrderCondition(GiamGia discount, BigDecimal grossAmount) {
        String condition = discount.getDieuKienApDung();
        if (condition == null || condition.isBlank()) {
            return;
        }
        Matcher matcher = MIN_ORDER_PATTERN.matcher(condition);
        if (matcher.find()) {
            BigDecimal minOrderAmount = parseVietnameseCurrencyAmount(matcher.group(1), matcher.group(2));
            if (minOrderAmount != null && grossAmount.compareTo(minOrderAmount) < 0) {
                throw new BusinessConflictException(
                        ErrorCode.EXPIRED_DISCOUNT_VOUCHER,
                        String.format("Mã giảm giá '%s' yêu cầu tổng tiền món tối thiểu %s (hiện tại: %s)",
                                discount.getMaGiamGia(), minOrderAmount, grossAmount)
                );
            }
            return;
        }
        // Hỗ trợ chuỗi chỉ chứa số nguyên thuần túy (VD: "200000")
        String trimmed = condition.trim();
        if (trimmed.matches("\\d+")) {
            BigDecimal minOrderAmount = new BigDecimal(trimmed);
            if (grossAmount.compareTo(minOrderAmount) < 0) {
                throw new BusinessConflictException(
                        ErrorCode.EXPIRED_DISCOUNT_VOUCHER,
                        String.format("Mã giảm giá '%s' yêu cầu tổng tiền món tối thiểu %s (hiện tại: %s)",
                                discount.getMaGiamGia(), minOrderAmount, grossAmount)
                );
            }
        }
    }

    private BigDecimal parseVietnameseCurrencyAmount(String numberToken, String unitToken) {
        if (numberToken == null || numberToken.isBlank()) {
            return null;
        }
        String normalizedNumber;
        if (numberToken.matches("\\d{1,3}(\\.\\d{3})+")) {
            normalizedNumber = numberToken.replace(".", "");
        } else {
            normalizedNumber = numberToken.replace(",", ".");
        }
        BigDecimal base;
        try {
            base = new BigDecimal(normalizedNumber);
        } catch (NumberFormatException ex) {
            return null;
        }
        if (unitToken == null) {
            return base;
        }
        String unit = unitToken.toLowerCase(Locale.ROOT);
        return switch (unit) {
            case "triệu", "tr" -> base.multiply(BigDecimal.valueOf(1_000_000));
            case "k", "nghìn", "ngàn" -> base.multiply(BigDecimal.valueOf(1_000));
            default -> base;
        };
    }

    @Override
    @Transactional(readOnly = true)
    public HoaDonResponseDTO getInvoiceDetail(String maHD) {
        HoaDon hoaDon = hoaDonRepository.findDetailByMaHD(maHD)
                .orElseThrow(() -> new ResourceNotFoundException("HoaDon", "maHD", maHD));
        return hoaDonMapper.toHoaDonResponseDTO(hoaDon);
    }

    @Override
    @Transactional(readOnly = true)
    public List<BestSellingDishProjection> getBestSellingDishes() {
        return monAnTrongHoaDonRepository.findBestSellingDishes();
    }

    @Override
    @Transactional(readOnly = true)
    public List<BestSellingDishProjection> getBestSellingDishesByDateRange(
            java.time.LocalDate startDate,
            java.time.LocalDate endDate) {
        return monAnTrongHoaDonRepository.findBestSellingDishesByDateRange(startDate, endDate);
    }

    @Override
    @Transactional(readOnly = true)
    public List<AreaRevenueStatProjection> getRevenueStatsByArea() {
        return hoaDonRepository.findRevenueStatsByArea();
    }

    @Override
    @Transactional(readOnly = true)
    public List<InvoiceDiscountCountProjection> getDiscountCountByCustomerName(String hoVaTen) {
        return hoaDonRepository.countDiscountsUsedByCustomerName(hoVaTen);
    }

    @Override
    @Transactional(readOnly = true)
    public List<PaymentDetailProjection> getAllPaymentDetails() {
        return thanhToanRepository.findAllCustomerPaymentDetails();
    }

    private Set<DatBan> resolveReservations(Set<String> reservationIds) {
        if (reservationIds == null || reservationIds.isEmpty()) {
            return new HashSet<>();
        }
        List<DatBan> reservations = datBanRepository.findAllById(reservationIds);
        if (reservations.size() != reservationIds.size()) {
            throw new ResourceNotFoundException("Một hoặc nhiều mã đặt bàn không tồn tại trong hệ thống");
        }
        return new HashSet<>(reservations);
    }
}
