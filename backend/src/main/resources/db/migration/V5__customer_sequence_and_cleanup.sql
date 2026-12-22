-- V5: Dọn bản ghi khách hàng không theo quy tắc và dùng bảng AUTO_INCREMENT để sinh mã KH09, KH10... an toàn

-- 1. Xóa các bản ghi không theo quy tắc (KH_VANGLAI, SDT NULL, hoặc mã timestamp >= 6 chữ số)
--    CHỈ xóa khi chưa phát sinh dữ liệu lịch sử để bảo toàn toàn vẹn khóa ngoại.
DELETE FROM `khachhang`
WHERE (
    `MaKH` = 'KH_VANGLAI'
    OR `SDT` IS NULL
    OR `MaKH` REGEXP '^KH[0-9]{6,}$'
)
AND NOT EXISTS (SELECT 1 FROM `datmon` dm WHERE dm.`MaKH` = `khachhang`.`MaKH`)
AND NOT EXISTS (SELECT 1 FROM `thanhtoan` tt WHERE tt.`MaKH` = `khachhang`.`MaKH`)
AND NOT EXISTS (SELECT 1 FROM `dattruoc` dt WHERE dt.`MaKH` = `khachhang`.`MaKH`)
AND NOT EXISTS (SELECT 1 FROM `ngoi` n WHERE n.`MaKH` = `khachhang`.`MaKH`)
AND NOT EXISTS (SELECT 1 FROM `dontiep` dtp WHERE dtp.`MaKH` = `khachhang`.`MaKH`)
AND NOT EXISTS (SELECT 1 FROM `sudunggiamgia` sd WHERE sd.`MaKH` = `khachhang`.`MaKH`);

-- 2. Tạo bảng sequence AUTO_INCREMENT trong MySQL để cấp mã khách hàng tăng dần không trùng khi nhiều máy cùng tạo
CREATE TABLE IF NOT EXISTS `khachhang_seq` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Đồng bộ giá trị khởi tạo = MAX số hiện tại trong các mã KH chuẩn (KH01..KH08 -> next = 9 => KH09)
SET @max_kh_num = (
  SELECT COALESCE(MAX(CAST(SUBSTRING(`MaKH`, 3) AS UNSIGNED)), 0)
  FROM `khachhang`
  WHERE `MaKH` REGEXP '^KH[0-9]{1,5}$'
);
SET @next_kh_num = @max_kh_num + 1;
SET @alter_sql = CONCAT('ALTER TABLE `khachhang_seq` AUTO_INCREMENT = ', @next_kh_num);
PREPARE stmt FROM @alter_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
