package com.examthala.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.examthala.dto.AcceptInvitationRequest;
import com.examthala.dto.InviteStaffRequest;
import com.examthala.dto.InviteStaffResponse;
import com.examthala.dto.UpdateRolePermissionsRequest;
import com.examthala.dto.UpdateUserRoleRequest;
import com.examthala.dto.UpdateUserStatusRequest;
import com.examthala.entity.Permission;
import com.examthala.entity.Role;
import com.examthala.entity.StaffInvitation;
import com.examthala.entity.User;
import com.examthala.entity.UserRole;
import com.examthala.entity.UserStatus;
import com.examthala.exception.ConflictException;
import com.examthala.exception.ForbiddenException;
import com.examthala.mapper.UserRbacMapper;
import com.examthala.repository.PermissionRepository;
import com.examthala.repository.RefreshTokenRepository;
import com.examthala.repository.RoleRepository;
import com.examthala.repository.SecurityAuditEventRepository;
import com.examthala.repository.StaffInvitationRepository;
import com.examthala.repository.UserRepository;
import com.examthala.repository.UserRoleRepository;
import com.examthala.security.AuthSecurityProperties;
import com.examthala.security.AuthenticatedUser;
import com.examthala.security.TokenHashingService;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

class StaffRbacServiceTest {

    private UserRepository userRepository;
    private RoleRepository roleRepository;
    private PermissionRepository permissionRepository;
    private UserRoleRepository userRoleRepository;
    private StaffInvitationRepository invitationRepository;
    private RefreshTokenRepository refreshTokenRepository;
    private TokenHashingService tokenHashingService;
    private StaffRbacService service;
    private HttpServletRequest request;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        roleRepository = mock(RoleRepository.class);
        permissionRepository = mock(PermissionRepository.class);
        userRoleRepository = mock(UserRoleRepository.class);
        invitationRepository = mock(StaffInvitationRepository.class);
        refreshTokenRepository = mock(RefreshTokenRepository.class);
        tokenHashingService = new TokenHashingService();
        request = mock(HttpServletRequest.class);

        service = new StaffRbacService(
                userRepository,
                roleRepository,
                permissionRepository,
                userRoleRepository,
                invitationRepository,
                refreshTokenRepository,
                mock(SecurityAuditEventRepository.class),
                tokenHashingService,
                new BCryptPasswordEncoder(4),
                new AuthSecurityProperties(5, 15, 48, 20, false),
                new UserRbacMapper(),
                mock(SecurityAuditService.class)
        );
    }

    @Test
    void blocksNonSuperAdminFromInvitingSuperAdmin() {
        AuthenticatedUser editor = new AuthenticatedUser(
                "u-editor", "editor@examthala.example", "Editor", 0,
                "CONTENT_EDITOR", "Content Editor", List.of("CONTENT_EDITOR"), List.of("users:manage"));
        Role superRole = role("r-super", "SUPER_ADMIN");
        when(userRepository.existsByEmailIgnoreCase("new@examthala.example")).thenReturn(false);
        when(roleRepository.findByIdWithPermissions("r-super")).thenReturn(Optional.of(superRole));

        assertThatThrownBy(() -> service.inviteStaff(editor, new InviteStaffRequest("New Admin", "new@examthala.example", "r-super"), request))
                .isInstanceOf(ForbiddenException.class)
                .hasFieldOrPropertyWithValue("errorCode", "PRIVILEGE_ESCALATION_DENIED");
    }

    @Test
    void inviteStaffUsesManualOutOfBandModeAndStoresHashedTokenOnly() {
        AuthenticatedUser superAdmin = superAdminPrincipal("u-1");
        Role editorRole = role("r-editor", "CONTENT_EDITOR");

        when(userRepository.existsByEmailIgnoreCase("editor@examthala.example")).thenReturn(false);
        when(roleRepository.findByIdWithPermissions("r-editor")).thenReturn(Optional.of(editorRole));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId("u-new");
            return u;
        });
        when(invitationRepository.save(any(StaffInvitation.class))).thenAnswer(inv -> {
            StaffInvitation si = inv.getArgument(0);
            si.setId("inv-1");
            return si;
        });

        InviteStaffResponse response = service.inviteStaff(
                superAdmin,
                new InviteStaffRequest("தமிழ் ஆசிரியர்", "editor@examthala.example", "r-editor"),
                request);

        assertThat(response.deliveryMode()).isEqualTo("MANUAL_OUT_OF_BAND");
        assertThat(response.invitationToken()).isNotBlank();
        assertThat(response.user().status()).isEqualTo("invited");
        assertThat(response.user().avatarInitial()).isNotBlank();
    }

    @Test
    void acceptInvitationRejectsReusedToken() {
        String raw = tokenHashingService.generateOpaqueToken();
        StaffInvitation used = new StaffInvitation();
        used.setAcceptedAt(Instant.now().minusSeconds(30));
        used.setExpiresAt(Instant.now().plus(1, ChronoUnit.DAYS));
        when(invitationRepository.findByTokenHashForUpdate(tokenHashingService.sha256Hex(raw)))
                .thenReturn(Optional.of(used));

        assertThatThrownBy(() -> service.acceptInvitation(new AcceptInvitationRequest(raw, "StrongPass#2026!"), request))
                .isInstanceOf(ConflictException.class)
                .hasFieldOrPropertyWithValue("errorCode", "INVITATION_ALREADY_USED");
    }

    @Test
    void blocksSelfSuspensionAndLastActiveSuperAdminSuspension() {
        AuthenticatedUser superAdmin = superAdminPrincipal("u-1");
        User user = activeUser("u-1");
        when(userRepository.findByIdForUpdate("u-1")).thenReturn(Optional.of(user));
        when(userRoleRepository.findByUserIdWithRolesAndPermissions("u-1"))
                .thenReturn(List.of(new UserRole(user, role("r-super", "SUPER_ADMIN"), true, user)));

        assertThatThrownBy(() -> service.updateUserStatus(superAdmin, "u-1", new UpdateUserStatusRequest("suspended"), request))
                .isInstanceOf(ConflictException.class)
                .hasFieldOrPropertyWithValue("errorCode", "SELF_SUSPENSION_BLOCKED");

        User otherSuperAdmin = activeUser("u-2");
        when(userRepository.findByIdForUpdate("u-2")).thenReturn(Optional.of(otherSuperAdmin));
        when(userRoleRepository.findByUserIdWithRolesAndPermissions("u-2"))
                .thenReturn(List.of(new UserRole(otherSuperAdmin, role("r-super", "SUPER_ADMIN"), true, user)));
        when(userRoleRepository.countActiveUsersByRoleCode("SUPER_ADMIN")).thenReturn(1L);

        assertThatThrownBy(() -> service.updateUserStatus(superAdmin, "u-2", new UpdateUserStatusRequest("suspended"), request))
                .isInstanceOf(ConflictException.class)
                .hasFieldOrPropertyWithValue("errorCode", "LAST_SUPER_ADMIN");
    }

    @Test
    void blocksDemotingLastActiveSuperAdmin() {
        AuthenticatedUser superAdmin = superAdminPrincipal("u-1");
        User user = activeUser("u-1");
        Role superRole = role("r-super", "SUPER_ADMIN");
        Role editorRole = role("r-editor", "CONTENT_EDITOR");

        when(userRepository.findByIdForUpdate("u-1")).thenReturn(Optional.of(user));
        when(roleRepository.findByIdWithPermissions("r-editor")).thenReturn(Optional.of(editorRole));
        when(userRoleRepository.findByUserIdWithRolesAndPermissions("u-1"))
                .thenReturn(List.of(new UserRole(user, superRole, true, user)));
        when(userRoleRepository.countActiveUsersByRoleCode("SUPER_ADMIN")).thenReturn(1L);

        assertThatThrownBy(() -> service.updateUserRole(superAdmin, "u-1", new UpdateUserRoleRequest("r-editor"), request))
                .isInstanceOf(ConflictException.class)
                .hasFieldOrPropertyWithValue("errorCode", "LAST_SUPER_ADMIN");
    }

    @Test
    void blocksRemovingUsersManageFromSuperAdminRole() {
        AuthenticatedUser superAdmin = superAdminPrincipal("u-1");
        Role superRole = role("r-super", "SUPER_ADMIN");
        when(roleRepository.findByIdWithPermissions("r-super")).thenReturn(Optional.of(superRole));

        assertThatThrownBy(() -> service.updateRolePermissions(
                superAdmin, "r-super", new UpdateRolePermissionsRequest(Set.of("exams:write")), request))
                .isInstanceOf(ConflictException.class)
                .hasFieldOrPropertyWithValue("errorCode", "LOCKOUT_PREVENTION");
    }

    @Test
    void updatingRolePermissionsInvalidatesAffectedUsersSessions() {
        AuthenticatedUser superAdmin = superAdminPrincipal("u-1");
        Role editorRole = role("r-editor", "CONTENT_EDITOR");
        Permission p = new Permission();
        p.setId("p1");
        p.setCode("exams:write");

        when(roleRepository.findByIdWithPermissions("r-editor")).thenReturn(Optional.of(editorRole));
        when(permissionRepository.findByCodeIn(Set.of("exams:write"))).thenReturn(List.of(p));
        when(roleRepository.save(any(Role.class))).thenAnswer(inv -> inv.getArgument(0));
        when(userRoleRepository.findUserIdsByRoleId("r-editor")).thenReturn(List.of("u-2", "u-3"));

        service.updateRolePermissions(superAdmin, "r-editor", new UpdateRolePermissionsRequest(Set.of("exams:write")), request);

        verify(userRepository).incrementTokenVersionForUsers(List.of("u-2", "u-3"));
        verify(refreshTokenRepository).revokeAllForUsers(eq(List.of("u-2", "u-3")), any(Instant.class), eq("permissions_changed"));
    }

    private AuthenticatedUser superAdminPrincipal(String id) {
        return new AuthenticatedUser(
                id, "super@examthala.example", "Super Admin", 0,
                "SUPER_ADMIN", "Super Administrator", List.of("SUPER_ADMIN"), List.of("users:manage", "audit_logs:read"));
    }

    private User activeUser(String id) {
        User u = new User();
        u.setId(id);
        u.setDisplayName("Admin");
        u.setAvatarInitial("A");
        u.setEmail(id + "@examthala.example");
        u.setStatusEnum(UserStatus.ACTIVE);
        return u;
    }

    private Role role(String id, String code) {
        Role r = new Role();
        r.setId(id);
        r.setCode(code);
        r.setName(code);
        return r;
    }
}
