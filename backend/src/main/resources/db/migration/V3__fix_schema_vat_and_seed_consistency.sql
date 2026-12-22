-- V3: Sửa cấu trúc khóa ngoại bảo toàn lịch sử, thêm VAT hóa đơn, định lượng nguyên liệu và đồng bộ bàn đã thanh toán

-- 1. Thêm cột TienVAT cho bảng hoadon để đồng bộ tổng tiền & VAT trên mọi máy
ALTER TABLE `hoadon`
  ADD COLUMN `TienVAT` DECIMAL(15,2) NOT NULL DEFAULT 0.00 AFTER `TongTien`;

-- 2. Thêm cột DinhLuong (định lượng tiêu hao cho 1 suất món) cho bảng nguyenlieumonan
ALTER TABLE `nguyenlieumonan`
  ADD COLUMN `DinhLuong` DECIMAL(10,3) NOT NULL DEFAULT 1.000;

UPDATE `nguyenlieumonan` SET `DinhLuong` = 0.200 WHERE `MaMon` = 'MON01' AND `MaNguyenLieu` = 'NL01'; -- Phở Bò Kobe: 0.2 Kg/tô
UPDATE `nguyenlieumonan` SET `DinhLuong` = 0.250 WHERE `MaMon` = 'MON02' AND `MaNguyenLieu` = 'NL02'; -- Cơm Cà Ri: 0.25 con gà/phần
UPDATE `nguyenlieumonan` SET `DinhLuong` = 0.200 WHERE `MaMon` = 'MON02' AND `MaNguyenLieu` = 'NL03'; -- Cơm Cà Ri: 0.2 Kg gạo/phần
UPDATE `nguyenlieumonan` SET `DinhLuong` = 0.100 WHERE `MaMon` = 'MON02' AND `MaNguyenLieu` = 'NL04'; -- Cơm Cà Ri: 0.1 hộp bột/phần
UPDATE `nguyenlieumonan` SET `DinhLuong` = 0.200 WHERE `MaMon` = 'MON03' AND `MaNguyenLieu` = 'NL05'; -- Bún Chả: 0.2 Kg thịt/phần
UPDATE `nguyenlieumonan` SET `DinhLuong` = 1.000 WHERE `MaMon` = 'MON04' AND `MaNguyenLieu` = 'NL02'; -- Gà Nướng nguyên con
UPDATE `nguyenlieumonan` SET `DinhLuong` = 0.600 WHERE `MaMon` = 'MON05' AND `MaNguyenLieu` = 'NL06'; -- Lẩu Thái: 0.6 Kg hải sản/nồi
UPDATE `nguyenlieumonan` SET `DinhLuong` = 0.150 WHERE `MaMon` = 'MON06' AND `MaNguyenLieu` = 'NL07'; -- Salad: 0.15 Kg cá ngừ/đĩa
UPDATE `nguyenlieumonan` SET `DinhLuong` = 0.150 WHERE `MaMon` = 'MON06' AND `MaNguyenLieu` = 'NL08'; -- Salad: 0.15 Kg xà lách/đĩa
UPDATE `nguyenlieumonan` SET `DinhLuong` = 0.250 WHERE `MaMon` = 'MON07' AND `MaNguyenLieu` = 'NL01'; -- Bò Lúc Lắc: 0.25 Kg bò/phần
UPDATE `nguyenlieumonan` SET `DinhLuong` = 0.300 WHERE `MaMon` = 'MON08' AND `MaNguyenLieu` = 'NL09'; -- Nước Ép Dưa Hấu: 0.3 quả/ly
UPDATE `nguyenlieumonan` SET `DinhLuong` = 0.050 WHERE `MaMon` = 'MON10' AND `MaNguyenLieu` = 'NL10'; -- Bia Heineken: 1/20 thùng (~1 lon)

-- 3. Giải phóng các bàn mẫu đã có hóa đơn Đã thanh toán (HD01-HD04, HD06) để không hiện nhầm là bàn đang phục vụ/chờ thu tiền
DELETE FROM `ngoi`
WHERE (`MaKH` = 'KH01' AND `MaBan` = 'BAN01')
   OR (`MaKH` = 'KH02' AND `MaBan` = 'BAN02')
   OR (`MaKH` = 'KH03' AND `MaBan` = 'BAN04')
   OR (`MaKH` = 'KH04' AND `MaBan` = 'BAN09')
   OR (`MaKH` = 'KH06' AND `MaBan` = 'BAN07');

UPDATE `banan`
SET `TrangThaiSuDung` = 'Trống'
WHERE `MaBan` IN ('BAN01', 'BAN02', 'BAN04', 'BAN07', 'BAN09')
  AND NOT EXISTS (SELECT 1 FROM `ngoi` n WHERE n.`MaBan` = `banan`.`MaBan`);

-- 4. Chặn ON DELETE CASCADE trên các bảng lịch sử món ăn / hóa đơn để tránh mất dữ liệu khi xóa vĩnh viễn
ALTER TABLE `datmon` DROP FOREIGN KEY `datmon_ibfk_2`;
ALTER TABLE `datmon`
  ADD CONSTRAINT `datmon_ibfk_2` FOREIGN KEY (`MaMon`) REFERENCES `thucdon` (`MaMon`) ON DELETE RESTRICT;

ALTER TABLE `monantronghoadon` DROP FOREIGN KEY `monantronghoadon_ibfk_2`;
ALTER TABLE `monantronghoadon`
  ADD CONSTRAINT `monantronghoadon_ibfk_2` FOREIGN KEY (`MaMon`) REFERENCES `thucdon` (`MaMon`) ON DELETE RESTRICT;
