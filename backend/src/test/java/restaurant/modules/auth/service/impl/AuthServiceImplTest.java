package restaurant.modules.auth.service.impl;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import restaurant.common.exception.AppException;
import restaurant.common.exception.ErrorCode;
import restaurant.common.security.CustomUserDetails;
import restaurant.common.security.CustomUserDetailsService;
import restaurant.common.security.JwtTokenProvider;
import restaurant.modules.auth.dto.JwtAuthResponseDTO;
import restaurant.modules.auth.dto.LoginRequestDTO;
import restaurant.modules.auth.dto.RefreshTokenRequestDTO;
import restaurant.modules.auth.dto.UserProfileResponseDTO;
import restaurant.modules.auth.enums.Role;
import restaurant.modules.hr.entity.NhanVien;
import restaurant.modules.hr.enums.TrangThaiLamViec;
import restaurant.modules.hr.repository.NhanVienRepository;

import java.time.LocalDate;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceImplTest {

    @Mock
    private AuthenticationManager authenticationManager;
    @Mock
    private JwtTokenProvider tokenProvider;
    @Mock
    private CustomUserDetailsService userDetailsService;
    @Mock
    private NhanVienRepository nhanVienRepository;

    @InjectMocks
    private AuthServiceImpl authService;

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("Đăng nhập thành công trả về cặp Access/Refresh Token và thông tin nhân viên")
    void login_success() {
        NhanVien nv = NhanVien.builder()
                .maNV("NV01")
                .hoVaTen("Nguyễn Văn Hùng")
                .chucVu("Quản lý")
                .username("quanly1")
                .passwordHash("hashed")
                .trangThaiLamViec(TrangThaiLamViec.DANG_LAM_VIEC)
                .build();
        CustomUserDetails details = CustomUserDetails.fromNhanVien(nv);
        Authentication auth = new UsernamePasswordAuthenticationToken(
                details, null, details.getAuthorities());

        when(authenticationManager.authenticate(any())).thenReturn(auth);
        when(nhanVienRepository.findByUsername("quanly1")).thenReturn(Optional.of(nv));
        when(tokenProvider.generateToken(auth)).thenReturn("access-jwt");
        when(tokenProvider.generateRefreshToken("quanly1")).thenReturn("refresh-jwt");

        JwtAuthResponseDTO result = authService.login(new LoginRequestDTO("quanly1", "123456"));

        assertThat(result.getAccessToken()).isEqualTo("access-jwt");
        assertThat(result.getRefreshToken()).isEqualTo("refresh-jwt");
        assertThat(result.getMaNV()).isEqualTo("NV01");
        assertThat(result.getRole()).isEqualTo(Role.ROLE_MANAGER);
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isSameAs(auth);
    }

    @Test
    @DisplayName("Đăng nhập sai mật khẩu ném BadCredentialsException")
    void login_badCredentials_throws() {
        when(authenticationManager.authenticate(any()))
                .thenThrow(new BadCredentialsException("Bad credentials"));

        assertThatThrownBy(() -> authService.login(new LoginRequestDTO("quanly1", "wrong")))
                .isInstanceOf(BadCredentialsException.class);
    }

    @Test
    @DisplayName("Refresh token thành công khi token hợp lệ và nhân viên còn đang làm việc")
    void refreshToken_success() {
        NhanVien nv = NhanVien.builder()
                .maNV("NV08")
                .hoVaTen("Hoàng Thu Thủy")
                .chucVu("Thu ngân")
                .username("thungan1")
                .passwordHash("hashed")
                .trangThaiLamViec(TrangThaiLamViec.DANG_LAM_VIEC)
                .build();
        CustomUserDetails details = CustomUserDetails.fromNhanVien(nv);

        when(tokenProvider.validateToken("valid-refresh")).thenReturn(true);
        when(tokenProvider.getUsernameFromToken("valid-refresh")).thenReturn("thungan1");
        when(userDetailsService.loadUserByUsername("thungan1")).thenReturn(details);
        when(nhanVienRepository.findByUsername("thungan1")).thenReturn(Optional.of(nv));
        when(tokenProvider.generateTokenFromUserDetails(details)).thenReturn("new-access");
        when(tokenProvider.generateRefreshToken("thungan1")).thenReturn("new-refresh");

        JwtAuthResponseDTO response = authService.refreshToken(new RefreshTokenRequestDTO("valid-refresh"));

        assertThat(response.getAccessToken()).isEqualTo("new-access");
        assertThat(response.getRefreshToken()).isEqualTo("new-refresh");
        assertThat(response.getRole()).isEqualTo(Role.ROLE_CASHIER);
    }

    @Test
    @DisplayName("Refresh token thất bại khi token hết hạn hoặc nhân viên đã nghỉ việc")
    void refreshToken_invalidOrInactive_throwsAppException() {
        when(tokenProvider.validateToken("expired-refresh")).thenReturn(false);

        assertThatThrownBy(() -> authService.refreshToken(new RefreshTokenRequestDTO("expired-refresh")))
                .isInstanceOf(AppException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.UNAUTHENTICATED);

        NhanVien inactive = NhanVien.builder()
                .maNV("NV10")
                .hoVaTen("Đinh Tiến Dũng")
                .chucVu("Bảo vệ")
                .username("baove1")
                .passwordHash("hashed")
                .trangThaiLamViec(TrangThaiLamViec.DA_NGHI_VIEC)
                .build();
        CustomUserDetails disabledDetails = CustomUserDetails.fromNhanVien(inactive);

        when(tokenProvider.validateToken("good-refresh")).thenReturn(true);
        when(tokenProvider.getUsernameFromToken("good-refresh")).thenReturn("baove1");
        when(userDetailsService.loadUserByUsername("baove1")).thenReturn(disabledDetails);

        assertThatThrownBy(() -> authService.refreshToken(new RefreshTokenRequestDTO("good-refresh")))
                .isInstanceOf(AppException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.UNAUTHORIZED_ACCESS);
    }

    @Test
    @DisplayName("Lấy hồ sơ cá nhân từ SecurityContextHolder và từ chối khi chưa xác thực")
    void getCurrentProfile_authenticatedAndUnauthenticated() {
        assertThatThrownBy(() -> authService.getCurrentProfile())
                .isInstanceOf(AppException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.UNAUTHENTICATED);

        NhanVien nv = NhanVien.builder()
                .maNV("NV03")
                .hoVaTen("Lê Văn Đạt")
                .tuoi(22)
                .chucVu("Phục vụ")
                .ngayBatDau(LocalDate.of(2024, 5, 20))
                .trangThaiLamViec(TrangThaiLamViec.DANG_LAM_VIEC)
                .username("phucvu1")
                .passwordHash("hashed")
                .build();
        CustomUserDetails details = CustomUserDetails.fromNhanVien(nv);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(details, null, details.getAuthorities())
        );
        when(nhanVienRepository.findByUsername("phucvu1")).thenReturn(Optional.of(nv));

        UserProfileResponseDTO profile = authService.getCurrentProfile();
        assertThat(profile.getMaNV()).isEqualTo("NV03");
        assertThat(profile.getRole()).isEqualTo(Role.ROLE_WAITER);
        assertThat(profile.getTrangThaiLamViec()).isEqualTo(TrangThaiLamViec.DANG_LAM_VIEC);
    }
}
