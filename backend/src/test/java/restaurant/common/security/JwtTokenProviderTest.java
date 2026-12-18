package restaurant.common.security;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.test.util.ReflectionTestUtils;
import restaurant.modules.auth.enums.Role;

import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtTokenProviderTest {

    private static final String VALID_BASE64_SECRET =
            "404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970";

    private JwtTokenProvider createProvider(String secret, long expMs, long refreshExpMs) {
        JwtTokenProvider provider = new JwtTokenProvider();
        ReflectionTestUtils.setField(provider, "jwtSecret", secret);
        ReflectionTestUtils.setField(provider, "jwtExpirationMs", expMs);
        ReflectionTestUtils.setField(provider, "refreshExpirationMs", refreshExpMs);
        provider.initAndValidateSecret();
        return provider;
    }

    @Test
    @DisplayName("Khởi tạo thất bại khi JWT_SECRET rỗng hoặc không đủ 256-bit hoặc sai Base64")
    void initAndValidateSecret_invalidSecrets_throwsIllegalState() {
        JwtTokenProvider emptyProvider = new JwtTokenProvider();
        ReflectionTestUtils.setField(emptyProvider, "jwtSecret", "   ");
        assertThatThrownBy(emptyProvider::initAndValidateSecret)
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("JWT_SECRET");

        JwtTokenProvider badBase64Provider = new JwtTokenProvider();
        ReflectionTestUtils.setField(badBase64Provider, "jwtSecret", "not!valid!base64!!!");
        assertThatThrownBy(badBase64Provider::initAndValidateSecret)
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Base64");

        String shortKey = Base64.getEncoder().encodeToString("too-short-key".getBytes());
        JwtTokenProvider shortProvider = new JwtTokenProvider();
        ReflectionTestUtils.setField(shortProvider, "jwtSecret", shortKey);
        assertThatThrownBy(shortProvider::initAndValidateSecret)
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("256-bit");
    }

    @Test
    @DisplayName("Tạo và xác thực Access Token & Refresh Token thành công")
    void generateAndValidateTokens_success() {
        JwtTokenProvider provider = createProvider(VALID_BASE64_SECRET, 60_000L, 120_000L);
        CustomUserDetails userDetails = CustomUserDetails.builder()
                .maNV("NV01")
                .username("quanly1")
                .password("encoded")
                .role(Role.ROLE_MANAGER)
                .active(true)
                .build();
        Authentication auth = new UsernamePasswordAuthenticationToken(
                userDetails, null, userDetails.getAuthorities());

        String accessToken = provider.generateToken(auth);
        String refreshToken = provider.generateRefreshToken("quanly1");

        assertThat(provider.validateToken(accessToken)).isTrue();
        assertThat(provider.validateToken(refreshToken)).isTrue();
        assertThat(provider.getUsernameFromToken(accessToken)).isEqualTo("quanly1");
        assertThat(provider.getUsernameFromToken(refreshToken)).isEqualTo("quanly1");
    }

    @Test
    @DisplayName("Token hết hạn hoặc bị chỉnh sửa chữ ký bị từ chối")
    void validateToken_expiredOrTampered_returnsFalse() {
        JwtTokenProvider expiredProvider = createProvider(VALID_BASE64_SECRET, -10_000L, -10_000L);
        CustomUserDetails userDetails = CustomUserDetails.builder()
                .maNV("NV03")
                .username("phucvu1")
                .password("encoded")
                .role(Role.ROLE_WAITER)
                .active(true)
                .build();

        String expiredToken = expiredProvider.generateTokenFromUserDetails(userDetails);
        assertThat(expiredProvider.validateToken(expiredToken)).isFalse();
        assertThat(expiredProvider.validateToken(expiredToken + "tampered")).isFalse();
        assertThat(expiredProvider.validateToken("invalid.jwt.token")).isFalse();
    }
}
