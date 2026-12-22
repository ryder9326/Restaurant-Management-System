-- V6: Đồng bộ trạng thái thanh toán của đơn gọi món (datmon) và trạng thái phiếu đặt bàn (datban) trực tiếp trên DB
-- Tránh lệ thuộc localStorage khi đồng bộ giữa các máy và giữ lịch sử đặt bàn thay vì xóa cứng.

-- 1. Thêm cột DaThanhToan và MaHD trên datmon
ALTER TABLE `datmon`
  ADD COLUMN `DaThanhToan` tinyint(1) NOT NULL DEFAULT 0 AFTER `MaBan`,
  ADD COLUMN `MaHD` varchar(20) DEFAULT NULL AFTER `DaThanhToan`,
  ADD KEY `idx_datmon_mahd` (`MaHD`),
  ADD CONSTRAINT `datmon_ibfk_hoadon` FOREIGN KEY (`MaHD`) REFERENCES `hoadon` (`MaHD`) ON DELETE SET NULL;

-- Backfill các lượt gọi món lịch sử (đã phục vụ / đã thanh toán xong hoặc không còn bàn đang phục vụ)
-- Giữ nguyên các lượt gọi món của bàn đang phục vụ chưa thanh toán (ví dụ BAN05).
UPDATE `datmon` dm
LEFT JOIN `banan` ba ON ba.MaBan = dm.MaBan
SET dm.DaThanhToan = 1
WHERE dm.TrangThai = 'Đã phục vụ'
  AND (
    dm.MaBan IS NULL
    OR ba.TrangThaiSuDung = 'Trống'
    OR EXISTS (
      SELECT 1 FROM `thanhtoan` tt
      WHERE tt.MaKH = dm.MaKH
        AND tt.TrangThai = 'Đã thanh toán'
    )
  )
  AND NOT (ba.TrangThaiSuDung = 'Đang sử dụng' AND dm.MaBan = 'BAN05');

-- 2. Thêm cột TrangThai trên datban (Đang chờ / Đã nhận bàn / Đã hủy)
ALTER TABLE `datban`
  ADD COLUMN `TrangThai` varchar(30) NOT NULL DEFAULT 'Đang chờ' AFTER `MaBan`;

-- Backfill các phiếu đặt bàn cũ đã gắn hóa đơn hoặc đã được bàn giải phóng về Trống
UPDATE `datban` db
LEFT JOIN `banan` ba ON ba.MaBan = db.MaBan
SET db.TrangThai = 'Đã nhận bàn'
WHERE EXISTS (
    SELECT 1 FROM `bantronghoadon` bthd WHERE bthd.MaDatBan = db.MaDatBan
  )
  OR ba.TrangThaiSuDung = 'Đang sử dụng';
