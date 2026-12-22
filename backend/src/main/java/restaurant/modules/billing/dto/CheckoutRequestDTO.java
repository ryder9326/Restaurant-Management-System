package restaurant.modules.billing.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;
import restaurant.modules.billing.enums.PhuongThucThanhToan;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

/**
 * Yêu cầu gộp Lập hóa đơn + Thanh toán trong một giao dịch nguyên tử (tránh để lại hóa đơn mồ côi nếu thanh toán lỗi).
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CheckoutRequestDTO {

    @NotBlank(message = "Mã hóa đơn không được để trống")
    @Size(max = 20, message = "Mã hóa đơn tối đa 20 ký tự")
    private String maHD;

    @NotBlank(message = "Mã khách hàng không được để trống")
    private String maKH;

    private String maBan;

    @NotNull(message = "Phương thức thanh toán không được để trống")
    private PhuongThucThanhToan phuongThuc;

    @Builder.Default
    private Set<String> maDatBanList = new HashSet<>();

    @NotEmpty(message = "Hóa đơn phải có ít nhất một món ăn")
    @Builder.Default
    private Map<String, Integer> monAnSoLuongMap = new HashMap<>();

    @Builder.Default
    private Set<String> maGiamGiaList = new HashSet<>();

    @Builder.Default
    private BigDecimal vatRate = BigDecimal.ZERO;
}
