package restaurant.common.security;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import restaurant.modules.auth.enums.Role;
import restaurant.modules.hr.entity.NhanVien;
import restaurant.modules.hr.enums.TrangThaiLamViec;

import static org.assertj.core.api.Assertions.assertThat;

class CustomUserDetailsTest {

    @Test
    @DisplayName("Ánh xạ chức vụ tiếng Việt có dấu sang đúng Role phân quyền")
    void fromNhanVien_mapsChucVuToExpectedRole() {
        assertRole("Quản trị viên", Role.ROLE_ADMIN);
        assertRole("ADMIN", Role.ROLE_ADMIN);
        assertRole("Quản lý", Role.ROLE_MANAGER);
        assertRole("Lễ tân", Role.ROLE_RECEPTIONIST);
        assertRole("Thu ngân", Role.ROLE_CASHIER);
        assertRole("Thủ kho", Role.ROLE_INVENTORY_STAFF);
        assertRole("Bếp trưởng", Role.ROLE_INVENTORY_STAFF);
        assertRole("Đầu bếp", Role.ROLE_INVENTORY_STAFF);
        assertRole("Phục vụ", Role.ROLE_WAITER);
        assertRole(null, Role.ROLE_WAITER);
    }

    @Test
    @DisplayName("Khóa tài khoản khi nhân viên nghỉ phép hoặc đã nghỉ việc")
    void fromNhanVien_disabledWhenNotWorking() {
        NhanVien active = NhanVien.builder()
                .maNV("NV01")
                .hoVaTen("Test")
                .chucVu("Quản lý")
                .username("ql1")
                .passwordHash("hash")
                .trangThaiLamViec(TrangThaiLamViec.DANG_LAM_VIEC)
                .build();
        NhanVien onLeave = NhanVien.builder()
                .maNV("NV02")
                .hoVaTen("Test 2")
                .chucVu("Phục vụ")
                .username("pv2")
                .passwordHash("hash")
                .trangThaiLamViec(TrangThaiLamViec.NGHI_PHEP)
                .build();
        NhanVien resigned = NhanVien.builder()
                .maNV("NV03")
                .hoVaTen("Test 3")
                .chucVu("Thu ngân")
                .username("tn3")
                .passwordHash("hash")
                .trangThaiLamViec(TrangThaiLamViec.DA_NGHI_VIEC)
                .build();

        assertThat(CustomUserDetails.fromNhanVien(active).isEnabled()).isTrue();
        assertThat(CustomUserDetails.fromNhanVien(active).isAccountNonLocked()).isTrue();

        assertThat(CustomUserDetails.fromNhanVien(onLeave).isEnabled()).isFalse();
        assertThat(CustomUserDetails.fromNhanVien(onLeave).isAccountNonLocked()).isFalse();

        assertThat(CustomUserDetails.fromNhanVien(resigned).isEnabled()).isFalse();
    }

    private void assertRole(String chucVu, Role expectedRole) {
        NhanVien nv = NhanVien.builder()
                .maNV("NV_TEST")
                .hoVaTen("Nhân viên")
                .chucVu(chucVu)
                .username("user")
                .passwordHash("hash")
                .trangThaiLamViec(TrangThaiLamViec.DANG_LAM_VIEC)
                .build();
        CustomUserDetails details = CustomUserDetails.fromNhanVien(nv);
        assertThat(details.getRole()).isEqualTo(expectedRole);
        assertThat(details.getAuthorities())
                .extracting("authority")
                .containsExactly(expectedRole.name());
    }
}
