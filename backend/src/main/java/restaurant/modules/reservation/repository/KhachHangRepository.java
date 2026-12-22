package restaurant.modules.reservation.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import restaurant.modules.reservation.entity.KhachHang;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

/**
 * Giao diện truy xuất dữ liệu khách hàng từ bảng {@code khachhang} trong MySQL.
 * Kết nối với {@code ReservationServiceImpl}, {@code NhanVienServiceImpl}, {@code MenuOrderServiceImpl}
 * và {@code BillingAndAnalyticsServiceImpl} để tra cứu khách hàng theo mã định danh hoặc số điện thoại.
 */
@Repository
public interface KhachHangRepository extends JpaRepository<KhachHang, String> {

    Optional<KhachHang> findBySdt(String sdt);

    boolean existsBySdt(String sdt);

    boolean existsBySdtAndMaKHNot(String sdt, String maKH);

    List<KhachHang> findByHoVaTenContainingIgnoreCase(String hoVaTen);

    @Query("""
        SELECT kh FROM KhachHang kh
        WHERE :keyword IS NULL OR :keyword = ''
           OR LOWER(kh.maKH) LIKE LOWER(CONCAT('%', :keyword, '%'))
           OR LOWER(kh.hoVaTen) LIKE LOWER(CONCAT('%', :keyword, '%'))
           OR LOWER(COALESCE(kh.sdt, '')) LIKE LOWER(CONCAT('%', :keyword, '%'))
    """)
    Page<KhachHang> searchByKeyword(@Param("keyword") String keyword, Pageable pageable);

    @Query("SELECT kh.maKH FROM KhachHang kh")
    List<String> findAllMaKH();

    @Query(value = """
        SELECT COUNT(*)
        FROM thanhtoan tt
        WHERE tt.MaKH = :maKH AND tt.TrangThai = 'Đã thanh toán'
    """, nativeQuery = true)
    long countPaidInvoicesByMaKH(@Param("maKH") String maKH);

    @Query(value = """
        SELECT COALESCE(SUM(hd.TongTien), 0)
        FROM thanhtoan tt
        JOIN hoadon hd ON tt.MaHD = hd.MaHD
        WHERE tt.MaKH = :maKH AND tt.TrangThai = 'Đã thanh toán'
    """, nativeQuery = true)
    BigDecimal sumTotalSpentByMaKH(@Param("maKH") String maKH);

    @Query(value = """
        SELECT COUNT(*)
        FROM dattruoc dt
        WHERE dt.MaKH = :maKH
    """, nativeQuery = true)
    long countReservationsByMaKH(@Param("maKH") String maKH);

    @Query(value = """
        SELECT sdgg.MaGiamGia
        FROM sudunggiamgia sdgg
        WHERE sdgg.MaKH = :maKH
        ORDER BY sdgg.MaGiamGia ASC
    """, nativeQuery = true)
    List<String> findUsedDiscountCodesByMaKH(@Param("maKH") String maKH);
}
