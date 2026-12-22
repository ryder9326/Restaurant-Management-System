package restaurant.common.security;

import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfigurationSource;

/**
 * Cấu hình trung tâm của Spring Security 6 thiết lập cơ chế bảo mật Stateless REST API bằng JWT.
 * Kết nối với {@code CorsConfig} (chính sách CORS), {@code JwtAuthenticationFilter} (kiểm tra token),
 * {@code JwtAuthenticationEntryPoint} (xử lý lỗi 401) và định nghĩa luật phân quyền truy cập theo
 * vai trò ({@code Role}) tới từng nhóm endpoint của 6 phân hệ nghiệp vụ trong hệ thống.
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final JwtAuthenticationEntryPoint jwtAuthenticationEntryPoint;
    private final JwtAccessDeniedHandler jwtAccessDeniedHandler;
    private final CorsConfigurationSource corsConfigurationSource;

    private static final String[] PUBLIC_ENDPOINTS = {
            "/auth/login",
            "/auth/refresh",
            "/v3/api-docs/**",
            "/swagger-ui/**",
            "/swagger-ui.html"
    };

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .cors(cors -> cors.configurationSource(corsConfigurationSource))
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(exception -> exception
                        .authenticationEntryPoint(jwtAuthenticationEntryPoint)
                        .accessDeniedHandler(jwtAccessDeniedHandler)
                )
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(PUBLIC_ENDPOINTS).permitAll()
                        // Nhân sự & quản trị hệ thống: chỉ ADMIN, MANAGER
                        .requestMatchers(HttpMethod.DELETE, "/hr/employees/**").hasAnyRole("ADMIN", "MANAGER")
                        .requestMatchers("/hr/**").hasAnyRole("ADMIN", "MANAGER")
                        // Kho nguyên liệu: chỉ ADMIN, MANAGER, INVENTORY_STAFF
                        .requestMatchers("/inventory/**").hasAnyRole("ADMIN", "MANAGER", "INVENTORY_STAFF")
                        // Bàn ăn & Đặt bàn: tách rõ quyền đọc, giải phóng bàn sau thanh toán, tạo bàn mới và quản lý đặt bàn
                        .requestMatchers(HttpMethod.GET, "/reservations/tables/**").authenticated()
                        .requestMatchers(HttpMethod.POST, "/reservations/tables/*/release").hasAnyRole("ADMIN", "MANAGER", "RECEPTIONIST", "CASHIER")
                        .requestMatchers(HttpMethod.POST, "/reservations/tables/**").hasAnyRole("ADMIN", "MANAGER")
                        .requestMatchers(HttpMethod.PATCH, "/reservations/tables/**").hasAnyRole("ADMIN", "MANAGER", "RECEPTIONIST", "CASHIER")
                        .requestMatchers(HttpMethod.GET, "/reservations/bookings/**").hasAnyRole("ADMIN", "MANAGER", "RECEPTIONIST", "WAITER")
                        .requestMatchers(HttpMethod.GET, "/reservations/customers/**").hasAnyRole("ADMIN", "MANAGER", "RECEPTIONIST", "WAITER")
                        .requestMatchers("/reservations/bookings/**", "/reservations/seat", "/reservations/customers/**").hasAnyRole("ADMIN", "MANAGER", "RECEPTIONIST")
                        .requestMatchers("/reservations/**").hasAnyRole("ADMIN", "MANAGER", "RECEPTIONIST")
                        // Thực đơn & Gọi món: chỉ ADMIN/MANAGER thêm-sửa-xóa món; chỉ WAITER đặt/sửa đơn; CASHIER chỉ đọc để thu tiền
                        .requestMatchers(HttpMethod.GET, "/menu-orders/menu/**").authenticated()
                        .requestMatchers(HttpMethod.PATCH, "/menu-orders/menu/*/status").hasAnyRole("ADMIN", "MANAGER", "INVENTORY_STAFF")
                        .requestMatchers(HttpMethod.POST, "/menu-orders/menu/**").hasAnyRole("ADMIN", "MANAGER")
                        .requestMatchers(HttpMethod.PUT, "/menu-orders/menu/**").hasAnyRole("ADMIN", "MANAGER")
                        .requestMatchers(HttpMethod.DELETE, "/menu-orders/menu/**").hasAnyRole("ADMIN", "MANAGER")
                        .requestMatchers(HttpMethod.GET, "/menu-orders/orders/**").hasAnyRole("ADMIN", "MANAGER", "WAITER", "CASHIER", "INVENTORY_STAFF")
                        .requestMatchers(HttpMethod.PATCH, "/menu-orders/orders/status").hasAnyRole("ADMIN", "MANAGER", "WAITER", "INVENTORY_STAFF")
                        .requestMatchers(HttpMethod.PATCH, "/menu-orders/orders/quantity").hasAnyRole("ADMIN", "MANAGER", "WAITER")
                        .requestMatchers(HttpMethod.POST, "/menu-orders/orders/**").hasAnyRole("ADMIN", "MANAGER", "WAITER")
                        .requestMatchers("/menu-orders/**").hasAnyRole("ADMIN", "MANAGER")
                        // Hóa đơn, Mã giảm giá & Báo cáo doanh thu: chỉ MANAGER xem analytics và tạo/xóa voucher
                        .requestMatchers("/billing/analytics/**").hasAnyRole("ADMIN", "MANAGER")
                        .requestMatchers(HttpMethod.GET, "/billing/discounts/**").hasAnyRole("ADMIN", "MANAGER", "CASHIER")
                        .requestMatchers("/billing/discounts/**").hasAnyRole("ADMIN", "MANAGER")
                        .requestMatchers("/billing/**").hasAnyRole("ADMIN", "MANAGER", "CASHIER")
                        .anyRequest().authenticated()
                )
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }
}
