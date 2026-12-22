package restaurant.modules.reservation.dto;

import lombok.*;

import java.math.BigDecimal;
import java.util.List;

/**
 * Thông tin tổng hợp khách hàng lấy trực tiếp từ MySQL (kèm số hóa đơn, tổng chi tiêu,
 * lượt đặt bàn và danh sách mã giảm giá đã dùng).
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CustomerSummaryDTO {
    private String maKH;
    private String hoVaTen;
    private String sdt;
    private String ghiChu;
    private long soHoaDonDaThanhToan;
    private BigDecimal tongChiTieu;
    private long soLuotDatBan;
    private List<String> maGiamGiaDaDung;
}
