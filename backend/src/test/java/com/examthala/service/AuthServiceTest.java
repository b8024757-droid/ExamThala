package com.examthala.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.examthala.config.AppProperties;
import com.examthala.dto.ChangePasswordRequest;
import com.examthala.dto.LoginRequest;
import com.examthala.entity.Permission;
import com.examthala.entity.RefreshToken;
import com.examthala.entity.Role;
import com.examthala.entity.User;
import com.examthala.entity.UserRole;
import com.examthala.entity.UserStatus;
import com.examthala.exception.UnauthorizedException;
import com.examthala.mapper.UserRbacMapper;
import com.examthala.repository.RefreshTokenRepository;
import com.examthala.repository.UserRepository;
import com.examthala.repository.UserRoleRepository;
import com.examthala.security.AuthSecurityProperties;
import com.examthala.security.AuthenticatedUser;
import com.examthala.security.CookieProperties;
import com.examthala.security.JwtProperties;
import com.examthala.security.JwtService;
import com.examthala.security.LoginRateLimiter;
import com.examthala.security.RefreshCookieService;
import com.examthala.security.TokenHashingService;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

class AuthServiceTest {

    private UserRepository userRepository;
    private UserRoleRepository userRoleRepository;
    private RefreshTokenRepository refreshTokenRepository;
    private PasswordEncoder passwordEncoder;
    private TokenHashingService tokenHashingService;
    private SecurityAuditService securityAuditService;
    private AuthService authService;
    private HttpServletRequest request;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        userRoleRepository = mock(UserRoleRepository.class);
        refreshTokenRepository = mock(RefreshTokenRepository.class);
        passwordEncoder = new BCryptPasswordEncoder(4); // fast cost strictly for unit tests
        tokenHashingService = new TokenHashingService();
        securityAuditService = mock(SecurityAuditService.class);
        request = mock(HttpServletRequest.class);
        when(request.getRemoteAddr()).thenReturn("127.0.0.1");

        String secret = Base64.getEncoder().encodeToString("unit-test-jwt-secret-key-must-be-at-least-32-bytes!".getBytes());
        JwtProperties jwtProps = new JwtProperties(secret, "examthala-api", "examthala-admin", 15, 7);
        CookieProperties cookieProps = new CookieProperties("examthala_rt", true, "Lax");
        AuthSecurityProperties authProps = new AuthSecurityProperties(3, 15, 48, 20, false);
        AppProperties appProps = new AppProperties(
                "ExamThala API",
                "test",
                new AppProperties.CorsProperties("http://localhost:3000", "GET,POST", "Content-Type", "X-Request-Id", true, 3600),
                new AppProperties.PdfProperties(25, "", null, null, null, null, null, null, null, null, null, null, null, null, null)
        );

        authService = new AuthService(
                userRepository,
                userRoleRepository,
                refreshTokenRepository,
                passwordEncoder,
                new JwtService(jwtProps),
                jwtProps,
                authProps,
                appProps,
                tokenHashingService,
                new RefreshCookieService(cookieProps, jwtProps),
                new LoginRateLimiter(authProps),
                new UserRbacMapper(),
                securityAuditService
        );
    }

    @Test
    void loginRejectsSuspendedAccountWithGenericMessage() {
        User suspended = activeUser("u1", "suspended@examthala.example", "StrongPass#2026!");
        suspended.setStatusEnum(UserStatus.SUSPENDED);
        when(userRepository.findByEmailIgnoreCaseAndDeletedAtIsNull("suspended@examthala.example"))
                .thenReturn(Optional.of(suspended));

        assertThatThrownBy(() -> authService.login(new LoginRequest("suspended@examthala.example", "StrongPass#2026!"), request))
                .isInstanceOf(UnauthorizedException.class)
                .hasMessage("Invalid email or password.");

        verify(refreshTokenRepository, never()).save(any());
    }

    @Test
    void loginLocksAccountAfterMaxFailedAttempts() {
        User user = activeUser("u1", "admin@examthala.example", "StrongPass#2026!");
        user.setFailedLoginAttempts(2);
        when(userRepository.findByEmailIgnoreCaseAndDeletedAtIsNull("admin@examthala.example"))
                .thenReturn(Optional.of(user));

        assertThatThrownBy(() -> authService.login(new LoginRequest("admin@examthala.example", "WrongPassword#1"), request))
                .isInstanceOf(UnauthorizedException.class)
                .hasMessage("Invalid email or password.");

        assertThat(user.getFailedLoginAttempts()).isEqualTo(3);
        assertThat(user.getLockedUntil()).isNotNull().isAfter(Instant.now());
    }

    @Test
    void refreshDetectsRevokedTokenReuseAndRevokesFamily() {
        User user = activeUser("u1", "admin@examthala.example", "StrongPass#2026!");
        String rawToken = tokenHashingService.generateOpaqueToken();
        RefreshToken revoked = new RefreshToken();
        revoked.setId("rt-1");
        revoked.setFamilyId("fam-99");
        revoked.setUser(user);
        revoked.setTokenHash(tokenHashingService.sha256Hex(rawToken));
        revoked.setExpiresAt(Instant.now().plus(1, ChronoUnit.DAYS));
        revoked.setRevokedAt(Instant.now().minusSeconds(60));
        revoked.setRevokedReason("rotated");

        when(refreshTokenRepository.findByTokenHashForUpdate(revoked.getTokenHash()))
                .thenReturn(Optional.of(revoked));

        assertThatThrownBy(() -> authService.refresh(rawToken, request))
                .isInstanceOf(UnauthorizedException.class)
                .hasFieldOrPropertyWithValue("errorCode", "REFRESH_TOKEN_REUSED");

        verify(refreshTokenRepository).revokeFamily(eq("fam-99"), any(Instant.class), eq("reuse_detected"));
    }

    @Test
    void refreshRotatesTokenTransactionallyForActiveUser() {
        User user = activeUser("u1", "admin@examthala.example", "StrongPass#2026!");
        String rawToken = tokenHashingService.generateOpaqueToken();
        RefreshToken valid = new RefreshToken();
        valid.setId("rt-old");
        valid.setFamilyId("fam-1");
        valid.setUser(user);
        valid.setTokenHash(tokenHashingService.sha256Hex(rawToken));
        valid.setExpiresAt(Instant.now().plus(1, ChronoUnit.DAYS));

        when(refreshTokenRepository.findByTokenHashForUpdate(valid.getTokenHash()))
                .thenReturn(Optional.of(valid));
        when(userRoleRepository.findByUserIdWithRolesAndPermissions("u1"))
                .thenReturn(List.of(userRole(user, "SUPER_ADMIN", "users:manage")));
        when(refreshTokenRepository.save(any(RefreshToken.class))).thenAnswer(inv -> {
            RefreshToken t = inv.getArgument(0);
            if (t.getId() == null) {
                t.setId("rt-new");
            }
            return t;
        });

        AuthService.AuthSessionResult result = authService.refresh(rawToken, request);
        assertThat(result.body().accessToken()).isNotBlank();
        assertThat(result.refreshCookie().isHttpOnly()).isTrue();
        assertThat(valid.getRevokedAt()).isNotNull();
        assertThat(valid.getRevokedReason()).isEqualTo("rotated");
        assertThat(valid.getReplacedById()).isEqualTo("rt-new");
    }

    @Test
    void changePasswordIncrementsTokenVersionAndRevokesAllRefreshTokens() {
        User user = activeUser("u1", "admin@examthala.example", "OldStrong#2026!");
        user.setTokenVersion(2);
        AuthenticatedUser principal = new AuthenticatedUser(
                "u1", "admin@examthala.example", "Admin", 2,
                "SUPER_ADMIN", "Super Administrator", List.of("SUPER_ADMIN"), List.of("users:manage"));

        when(userRepository.findByIdForUpdate("u1")).thenReturn(Optional.of(user));

        authService.changePassword(principal, new ChangePasswordRequest("OldStrong#2026!", "NewStrong#2027!"), request);

        assertThat(user.getTokenVersion()).isEqualTo(3);
        assertThat(passwordEncoder.matches("NewStrong#2027!", user.getPasswordHash())).isTrue();
        verify(refreshTokenRepository).revokeAllForUser(eq("u1"), any(Instant.class), eq("password_changed"));
    }

    private User activeUser(String id, String email, String rawPassword) {
        User user = new User();
        user.setId(id);
        user.setDisplayName("Admin User");
        user.setAvatarInitial("A");
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        user.setStatusEnum(UserStatus.ACTIVE);
        return user;
    }

    private UserRole userRole(User user, String roleCode, String permissionCode) {
        Permission perm = new Permission();
        perm.setId("p1");
        perm.setCode(permissionCode);
        Role role = new Role();
        role.setId("r1");
        role.setCode(roleCode);
        role.setName(roleCode);
        role.setPermissions(Set.of(perm));
        return new UserRole(user, role, true);
    }
}
