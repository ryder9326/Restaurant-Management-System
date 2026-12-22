package restaurant.modules.reservation.repository;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Component;

import java.sql.PreparedStatement;
import java.sql.Statement;

/**
 * Cấp phát mã khách hàng tăng dần ({@code KH09}, {@code KH10}...) dựa trên bảng MySQL
 * {@code khachhang_seq} có {@code AUTO_INCREMENT}, đảm bảo không trùng mã khi nhiều máy cùng tạo.
 */
@Component
@RequiredArgsConstructor
public class CustomerSequenceGenerator {

    private final JdbcTemplate jdbcTemplate;

    public String nextCustomerCode() {
        KeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcTemplate.update(connection -> {
            PreparedStatement ps = connection.prepareStatement(
                    "INSERT INTO khachhang_seq () VALUES ()",
                    Statement.RETURN_GENERATED_KEYS
            );
            return ps;
        }, keyHolder);
        Number key = keyHolder.getKey();
        if (key == null) {
            throw new IllegalStateException("Không thể cấp mã khách hàng tự tăng từ khachhang_seq");
        }
        return String.format("KH%02d", key.longValue());
    }
}
