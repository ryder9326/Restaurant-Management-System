-- V4: Khách hàng vãng lai dùng chung (không tạo SĐT giả) và gắn trực tiếp MaBan vào từng lượt gọi món datmon

INSERT INTO `khachhang` (`MaKH`, `HoVaTen`, `SDT`, `GhiChu`)
SELECT 'KH_VANGLAI', 'Khách vãng lai', NULL, 'Tài khoản dùng chung cho khách lẻ không đăng ký số điện thoại'
WHERE NOT EXISTS (SELECT 1 FROM `khachhang` WHERE `MaKH` = 'KH_VANGLAI');

ALTER TABLE `datmon`
  ADD COLUMN `MaBan` VARCHAR(20) NULL AFTER `GhiChu`,
  ADD KEY `idx_datmon_maban` (`MaBan`),
  ADD CONSTRAINT `fk_datmon_banan` FOREIGN KEY (`MaBan`) REFERENCES `banan` (`MaBan`) ON DELETE SET NULL;

-- Đồng bộ MaBan cho lượt gọi món đang mở của KH05 trong dữ liệu mẫu
UPDATE `datmon`
SET `MaBan` = 'BAN05'
WHERE `MaKH` = 'KH05' AND `MaBan` IS NULL;
