package restaurant.common.persistence.converter;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import restaurant.modules.billing.converter.PhuongThucThanhToanConverter;
import restaurant.modules.billing.converter.TrangThaiThanhToanConverter;
import restaurant.modules.billing.enums.PhuongThucThanhToan;
import restaurant.modules.billing.enums.TrangThaiThanhToan;
import restaurant.modules.hr.converter.BuoiLamViecConverter;
import restaurant.modules.hr.converter.TrangThaiLamViecConverter;
import restaurant.modules.hr.enums.BuoiLamViec;
import restaurant.modules.hr.enums.TrangThaiLamViec;
import restaurant.modules.menuorder.converter.TrangThaiDatMonConverter;
import restaurant.modules.menuorder.enums.TrangThaiDatMon;
import restaurant.modules.reservation.converter.TrangThaiBanConverter;
import restaurant.modules.reservation.enums.TrangThaiBan;

import static org.assertj.core.api.Assertions.assertThat;

class EnumConvertersTest {

    @Test
    @DisplayName("Chuyển đổi hai chiều giữa Enum Java và nhãn tiếng Việt trong MySQL")
    void allEnumConverters_roundTripCleanly() {
        var banConv = new TrangThaiBanConverter();
        assertThat(banConv.convertToDatabaseColumn(TrangThaiBan.TRONG)).isEqualTo("Trống");
        assertThat(banConv.convertToEntityAttribute("Đang sử dụng")).isEqualTo(TrangThaiBan.DANG_PHUC_VU);

        var datMonConv = new TrangThaiDatMonConverter();
        assertThat(datMonConv.convertToDatabaseColumn(TrangThaiDatMon.CHO_CHE_BIEN)).isEqualTo("Chờ chế biến");
        assertThat(datMonConv.convertToEntityAttribute("Đã phục vụ")).isEqualTo(TrangThaiDatMon.DA_PHUC_VU);

        var payStatusConv = new TrangThaiThanhToanConverter();
        assertThat(payStatusConv.convertToDatabaseColumn(TrangThaiThanhToan.DA_THANH_TOAN)).isEqualTo("Đã thanh toán");
        assertThat(payStatusConv.convertToEntityAttribute("Chưa thanh toán")).isEqualTo(TrangThaiThanhToan.CHO_THANH_TOAN);

        var payMethodConv = new PhuongThucThanhToanConverter();
        assertThat(payMethodConv.convertToDatabaseColumn(PhuongThucThanhToan.CHUYEN_KHOAN)).isEqualTo("Chuyển khoản");
        assertThat(payMethodConv.convertToEntityAttribute("Thẻ tín dụng")).isEqualTo(PhuongThucThanhToan.THE_NGAN_HANG);

        var workStatusConv = new TrangThaiLamViecConverter();
        assertThat(workStatusConv.convertToDatabaseColumn(TrangThaiLamViec.DANG_LAM_VIEC)).isEqualTo("Đang làm");
        assertThat(workStatusConv.convertToEntityAttribute("Nghỉ phép")).isEqualTo(TrangThaiLamViec.NGHI_PHEP);

        var shiftConv = new BuoiLamViecConverter();
        assertThat(shiftConv.convertToDatabaseColumn(BuoiLamViec.CA_NGAY)).isEqualTo("Cả Ngày");
        assertThat(shiftConv.convertToEntityAttribute("Ca Sáng")).isEqualTo(BuoiLamViec.CA_SANG);
    }
}
