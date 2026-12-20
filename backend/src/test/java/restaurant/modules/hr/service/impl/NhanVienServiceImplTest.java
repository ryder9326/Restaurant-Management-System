package restaurant.modules.hr.service.impl;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import restaurant.common.exception.AppException;
import restaurant.common.exception.BusinessConflictException;
import restaurant.common.exception.ErrorCode;
import restaurant.common.security.CustomUserDetails;
import restaurant.modules.auth.enums.Role;
import restaurant.modules.hr.dto.CaLamViecDTO;
import restaurant.modules.hr.dto.NhanVienRequestDTO;
import restaurant.modules.hr.dto.NhanVienResponseDTO;
import restaurant.modules.hr.entity.CaLamViec;
import restaurant.modules.hr.entity.NhanVien;
import restaurant.modules.hr.entity.id.CaLamViecId;
import restaurant.modules.hr.enums.BuoiLamViec;
import restaurant.modules.hr.enums.TrangThaiLamViec;
import restaurant.modules.hr.mapper.NhanVienMapper;
import restaurant.modules.hr.repository.CaLamViecRepository;
import restaurant.modules.hr.repository.NhanVienRepository;
import restaurant.modules.reservation.entity.BanAn;
import restaurant.modules.reservation.entity.KhachHang;
import restaurant.modules.reservation.repository.BanAnRepository;
import restaurant.modules.reservation.repository.KhachHangRepository;

import java.time.LocalDate;
import java.util.HashSet;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class NhanVienServiceImplTest {

    @Mock
    private NhanVienRepository nhanVienRepository;
    @Mock
    private CaLamViecRepository caLamViecRepository;
    @Mock
    private BanAnRepository banAnRepository;
    @Mock
    private KhachHangRepository khachHangRepository;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Spy
    private NhanVienMapper nhanVienMapper = new NhanVienMapper();

    @InjectMocks
    private NhanVienServiceImpl nhanVienService;

    @AfterEach
    void cleanup() {
        SecurityContextHolder.clearContext();
    }

    private void mockCaller(Role role) {
        CustomUserDetails caller = CustomUserDetails.builder()
                .maNV("CALLER")
                .username("caller")
                .password("x")
                .role(role)
                .active(true)
                .build();
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(caller, null, caller.getAuthorities())
        );
    }

    @Test
    @DisplayName("Chống leo thang quyền: MANAGER không được tạo ADMIN/MANAGER, nhưng ADMIN được phép")
    void createNhanVien_roleHierarchyEnforcement() {
        mockCaller(Role.ROLE_MANAGER);
        NhanVienRequestDTO managerReq = NhanVienRequestDTO.builder()
                .maNV("NV99")
                .hoVaTen("Quản lý mới")
                .tuoi(30)
                .chucVu("Quản lý")
                .trangThaiLamViec(TrangThaiLamViec.DANG_LAM_VIEC)
                .username("newql")
                .password("123456")
                .build();

        assertThatThrownBy(() -> nhanVienService.createNhanVien(managerReq))
                .isInstanceOf(AppException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.UNAUTHORIZED_ACCESS);

        // MANAGER tạo nhân viên Phục vụ -> thành công
        NhanVienRequestDTO waiterReq = NhanVienRequestDTO.builder()
                .maNV("NV98")
                .hoVaTen("Phục vụ mới")
                .tuoi(21)
                .chucVu("Phục vụ")
                .trangThaiLamViec(TrangThaiLamViec.DANG_LAM_VIEC)
                .username("pv98")
                .password("123456")
                .build();

        when(nhanVienRepository.existsById("NV98")).thenReturn(false);
        when(nhanVienRepository.existsByUsername("pv98")).thenReturn(false);
        when(passwordEncoder.encode("123456")).thenReturn("bcrypt_hash");
        when(nhanVienRepository.save(any(NhanVien.class))).thenAnswer(inv -> inv.getArgument(0));

        NhanVienResponseDTO created = nhanVienService.createNhanVien(waiterReq);
        assertThat(created.getMaNV()).isEqualTo("NV98");
        verify(passwordEncoder).encode("123456");

        // ADMIN tạo tài khoản Quản lý -> thành công
        mockCaller(Role.ROLE_ADMIN);
        when(nhanVienRepository.existsById("NV99")).thenReturn(false);
        when(nhanVienRepository.existsByUsername("newql")).thenReturn(false);
        when(passwordEncoder.encode("123456")).thenReturn("bcrypt_ql");

        NhanVienResponseDTO adminCreated = nhanVienService.createNhanVien(managerReq);
        assertThat(adminCreated.getChucVu()).isEqualTo("Quản lý");
    }

    @Test
    @DisplayName("MANAGER không được chỉnh sửa hồ sơ của ADMIN/MANAGER khác")
    void updateNhanVien_blocksManagerEditingPrivilegedUser() {
        mockCaller(Role.ROLE_MANAGER);
        NhanVien existingManager = NhanVien.builder()
                .maNV("NV01")
                .hoVaTen("Nguyễn Văn Hùng")
                .chucVu("Quản lý")
                .trangThaiLamViec(TrangThaiLamViec.DANG_LAM_VIEC)
                .build();
        when(nhanVienRepository.findById("NV01")).thenReturn(Optional.of(existingManager));

        NhanVienRequestDTO dto = NhanVienRequestDTO.builder()
                .maNV("NV01")
                .hoVaTen("Sửa tên")
                .chucVu("Phục vụ")
                .trangThaiLamViec(TrangThaiLamViec.DANG_LAM_VIEC)
                .build();

        assertThatThrownBy(() -> nhanVienService.updateNhanVien("NV01", dto))
                .isInstanceOf(AppException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.UNAUTHORIZED_ACCESS);
    }

    @Test
    @DisplayName("Gán quản lý: chặn tự quản lý và yêu cầu quản lý phải đang làm việc")
    void assignManager_validationAndSuccess() {
        assertThatThrownBy(() -> nhanVienService.assignManager("NV03", "NV03"))
                .isInstanceOf(BusinessConflictException.class);

        NhanVien sub = NhanVien.builder().maNV("NV03").trangThaiLamViec(TrangThaiLamViec.DANG_LAM_VIEC).build();
        NhanVien inactiveMgr = NhanVien.builder().maNV("NV01").trangThaiLamViec(TrangThaiLamViec.NGHI_PHEP).build();

        when(nhanVienRepository.findById("NV03")).thenReturn(Optional.of(sub));
        when(nhanVienRepository.findById("NV01")).thenReturn(Optional.of(inactiveMgr));

        assertThatThrownBy(() -> nhanVienService.assignManager("NV03", "NV01"))
                .isInstanceOf(BusinessConflictException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.UNAUTHORIZED_ACCESS);

        inactiveMgr.setTrangThaiLamViec(TrangThaiLamViec.DANG_LAM_VIEC);
        inactiveMgr.setNhanVienCapDuoi(new HashSet<>());
        nhanVienService.assignManager("NV03", "NV01");
        assertThat(inactiveMgr.getNhanVienCapDuoi()).contains(sub);
    }

    @Test
    @DisplayName("Xếp ca làm việc và phân công phục vụ bàn / đón tiếp khách")
    void assignShiftAndTableAndReception_success() {
        LocalDate date = LocalDate.of(2026, 11, 20);
        NhanVien nv = NhanVien.builder()
                .maNV("NV03")
                .hoVaTen("Lê Văn Đạt")
                .trangThaiLamViec(TrangThaiLamViec.DANG_LAM_VIEC)
                .banAnPhucVu(new HashSet<>())
                .khachHangDonTiep(new HashSet<>())
                .build();
        CaLamViecDTO shiftReq = CaLamViecDTO.builder()
                .maNV("NV03")
                .buoiLamViec(BuoiLamViec.CA_SANG)
                .ngayLamViec(date)
                .build();
        CaLamViecId shiftId = new CaLamViecId("NV03", BuoiLamViec.CA_SANG, date);

        when(nhanVienRepository.findById("NV03")).thenReturn(Optional.of(nv));
        when(caLamViecRepository.existsById(shiftId)).thenReturn(false);
        when(caLamViecRepository.save(any(CaLamViec.class))).thenAnswer(inv -> inv.getArgument(0));

        CaLamViecDTO savedShift = nhanVienService.assignShift(shiftReq);
        assertThat(savedShift.getBuoiLamViec()).isEqualTo(BuoiLamViec.CA_SANG);

        BanAn ban = BanAn.builder().maBan("BAN01").build();
        KhachHang kh = KhachHang.builder().maKH("KH01").build();
        when(banAnRepository.findById("BAN01")).thenReturn(Optional.of(ban));
        when(khachHangRepository.findById("KH01")).thenReturn(Optional.of(kh));

        nhanVienService.assignTableToWaiter("NV03", "BAN01");
        nhanVienService.recordCustomerReception("NV03", "KH01");

        assertThat(nv.getBanAnPhucVu()).contains(ban);
        assertThat(nv.getKhachHangDonTiep()).contains(kh);
    }

    @Test
    @DisplayName("Chặn tạo nhân viên có username nhưng thiếu mật khẩu")
    void createNhanVien_usernameWithoutPassword_throwsValidationError() {
        mockCaller(Role.ROLE_ADMIN);
        NhanVienRequestDTO missingPwd = NhanVienRequestDTO.builder()
                .maNV("NV97")
                .hoVaTen("Lễ tân mới")
                .tuoi(22)
                .chucVu("Lễ tân")
                .trangThaiLamViec(TrangThaiLamViec.DANG_LAM_VIEC)
                .username("letan97")
                .password(null)
                .build();

        assertThatThrownBy(() -> nhanVienService.createNhanVien(missingPwd))
                .isInstanceOf(BusinessConflictException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.VALIDATION_ERROR);
    }
}
