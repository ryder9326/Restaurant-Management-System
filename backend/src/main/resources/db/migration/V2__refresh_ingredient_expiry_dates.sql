-- Làm mới hạn sử dụng các nguyên liệu mẫu đã quá hạn để các món đang bán không bị báo hết nguyên liệu sai
UPDATE `nguyenlieu`
SET `HanSuDung` = '2027-12-31'
WHERE `MaNguyenLieu` IN ('NL01', 'NL02', 'NL05', 'NL06', 'NL07', 'NL08', 'NL09')
  AND `HanSuDung` < '2027-01-01';
