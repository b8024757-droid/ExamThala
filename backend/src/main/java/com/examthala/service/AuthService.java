package com.examthala.service;

import com.examthala.config.AppProperties;
import com.examthala.dto.AuthTokenResponse;
import com.examthala.dto.ChangePasswordRequest;
import com.examthala.dto.CurrentUserResponse;
import com.examthala.dto.LoginRequest;
import com.examthala.entity.Permission;
import com.examthala.entity.RefreshToken;
import com.examthala.entity.Role;
import com.examthala.entity.User;
import com.examthala.entity.UserRole;
import com.examthala.exception.BadRequestException;
import com.examthala.exception.ForbiddenException;
import com.examthala.exception.TooManyRequestsException;
import com.examthala.exception.UnauthorizedException;
import com.examthala.mapper.UserRbacMapper;
import com.examthala.repository.RefreshTokenRepository;
import com.examthala.repository.UserRepository;
import com.examthala.repository.UserRoleRepository;
import com.examthala.security.AuthSecurityProperties;
import com.examthala.security.AuthenticatedUser;
import com.examthala.security.JwtProperties;
import com.examthala.security.JwtService;
import com.examthala.security.LoginRateLimiter;
import com.examthala.security.RefreshCookieService;
import com.examthala.security.RequestMetadataUtil;
import com.examthala.security.TokenHashingService;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.ResponseCookie;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Handles staff login, rotating refresh-token sessions with reuse detection,
 * logout, current-user inspection, and password changes.
 */
@Service
public class AuthService {

    private static final String GENERIC_INVALID_CREDENTIALS = "Invalid email or password.";

    private final UserRepository userRepository;
    private final UserRoleRepository userRoleRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final JwtProperties jwtProperties;
    private final AuthSecurityProperties authSecurityProperties;
    private final AppProperties appProperties;
    private final TokenHashingService tokenHashingService;
    private final RefreshCookieService refreshCookieService;
    private final LoginRateLimiter loginRateLimiter;
    private final UserRbacMapper userRbacMapper;
    private final SecurityAuditService securityAuditService;
    private final String dummyBcryptHash;

    public AuthService(
            UserRepository userRepository,
            UserRoleRepository userRoleRepository,
            RefreshTokenRepository refreshTokenRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            JwtProperties jwtProperties,
            AuthSecurityProperties authSecurityProperties,
            AppProperties appProperties,
            TokenHashingService tokenHashingService,
            RefreshCookieService refreshCookieService,
            LoginRateLimiter loginRateLimiter,
            UserRbacMapper userRbacMapper,
            SecurityAuditService securityAuditService
    ) {
        this.userRepository = userRepository;
        this.userRoleRepository = userRoleRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.jwtProperties = jwtProperties;
        this.authSecurityProperties = authSecurityProperties;
        this.appProperties = appProperties;
        this.tokenHashingService = tokenHashingService;
        this.refreshCookieService = refreshCookieService;
        this.loginRateLimiter = loginRateLimiter;
        this.userRbacMapper = userRbacMapper;
        this.securityAuditService = securityAuditService;
        this.dummyBcryptHash = passwordEncoder.encode(UUID.randomUUID().toString());
    }

    @Transactional(noRollbackFor = {UnauthorizedException.class, TooManyRequestsException.class})
    public AuthSessionResult login(LoginRequest request, HttpServletRequest httpRequest) {
        String ipAddress = RequestMetadataUtil.extractIpAddress(httpRequest);
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);

        if (!loginRateLimiter.allowAttempt(ipAddress, normalizedEmail)) {
            securityAuditService.recordWithExplicitActor(
                    null, normalizedEmail, null,
                    "LOGIN_RATE_LIMITED", "auth", null, null,
                    "DENIED", "Login attempt blocked by rate limiter.", httpRequest);
            throw new TooManyRequestsException(
                    "TOO_MANY_REQUESTS",
                    "Too many login attempts. Please wait a minute and try again.");
        }

        Optional<User> optionalUser = userRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(normalizedEmail);
        if (optionalUser.isEmpty()) {
            // Constant-work verification against dummy hash prevents email timing enumeration.
            passwordEncoder.matches(request.password(), dummyBcryptHash);
            securityAuditService.recordWithExplicitActor(
                    null, normalizedEmail, null,
                    "LOGIN_FAILED", "auth", null, null,
                    "FAILURE", "Authentication failed for unknown or deleted account.", httpRequest);
            throw new UnauthorizedException("INVALID_CREDENTIALS", GENERIC_INVALID_CREDENTIALS);
        }

        User user = optionalUser.get();
        Instant now = Instant.now();

        if (!user.isActive() || user.getPasswordHash() == null || user.getPasswordHash().isBlank()) {
            passwordEncoder.matches(request.password(), dummyBcryptHash);
            securityAuditService.recordWithExplicitActor(
                    user.getId(), user.getEmail(), null,
                    "LOGIN_FAILED", "user", user.getId(), user.getId(),
                    "DENIED", "Authentication rejected because account is not active.", httpRequest);
            throw new UnauthorizedException("INVALID_CREDENTIALS", GENERIC_INVALID_CREDENTIALS);
        }

        if (user.getLockedUntil() != null && user.getLockedUntil().isAfter(now)) {
            passwordEncoder.matches(request.password(), dummyBcryptHash);
            securityAuditService.recordWithExplicitActor(
                    user.getId(), user.getEmail(), null,
                    "LOGIN_LOCKED", "user", user.getId(), user.getId(),
                    "DENIED", "Authentication rejected because account is temporarily locked.", httpRequest);
            throw new UnauthorizedException("INVALID_CREDENTIALS", GENERIC_INVALID_CREDENTIALS);
        }

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            handleFailedPasswordAttempt(user, now, httpRequest);
            throw new UnauthorizedException("INVALID_CREDENTIALS", GENERIC_INVALID_CREDENTIALS);
        }

        List<UserRole> userRoles = userRoleRepository.findByUserIdWithRolesAndPermissions(user.getId());
        if (userRoles.isEmpty()) {
            securityAuditService.recordWithExplicitActor(
                    user.getId(), user.getEmail(), null,
                    "LOGIN_FAILED", "user", user.getId(), user.getId(),
                    "DENIED", "Authentication rejected because no roles are assigned.", httpRequest);
            throw new UnauthorizedException("INVALID_CREDENTIALS", GENERIC_INVALID_CREDENTIALS);
        }

        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        user.setLastActiveAt(now);
        userRepository.save(user);

        String familyId = UUID.randomUUID().toString();
        AuthSessionResult result = issueSession(user, userRoles, familyId, now, httpRequest);

        securityAuditService.recordWithExplicitActorInTransaction(
                user.getId(), user.getEmail(), userRoles.getFirst().getRole().getCode(),
                "LOGIN_SUCCESS", "user", user.getId(), user.getId(),
                "SUCCESS", "Staff member signed in.", httpRequest);
        return result;
    }

    @Transactional(noRollbackFor = UnauthorizedException.class)
    public AuthSessionResult refresh(String rawRefreshToken, HttpServletRequest httpRequest) {
        validateOriginForCookieAuth(httpRequest);

        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            throw new UnauthorizedException("INVALID_REFRESH_TOKEN", "Refresh session is missing or invalid.");
        }

        Instant now = Instant.now();
        String tokenHash = tokenHashingService.sha256Hex(rawRefreshToken);

        RefreshToken existing = refreshTokenRepository.findByTokenHashForUpdate(tokenHash)
                .orElseThrow(() -> {
                    securityAuditService.recordWithExplicitActor(
                            null, null, null,
                            "REFRESH_FAILED", "refresh_token", null, null,
                            "FAILURE", "Refresh attempted with unknown token.", httpRequest);
                    return new UnauthorizedException("INVALID_REFRESH_TOKEN", "Refresh session is invalid or expired.");
                });

        User user = existing.getUser();

        if (existing.getRevokedAt() != null) {
            // Reuse detection: revoke the entire token family immediately.
            refreshTokenRepository.revokeFamily(existing.getFamilyId(), now, "reuse_detected");
            securityAuditService.recordWithExplicitActor(
                    user.getId(), user.getEmail(), null,
                    "REFRESH_TOKEN_REUSE_DETECTED", "refresh_token", existing.getId(), user.getId(),
                    "DENIED", "Revoked refresh token reused; entire token family revoked.", httpRequest);
            throw new UnauthorizedException("REFRESH_TOKEN_REUSED", "Session was invalidated for security reasons. Please sign in again.");
        }

        if (existing.getExpiresAt().isBefore(now)) {
            existing.setRevokedAt(now);
            existing.setRevokedReason("expired");
            refreshTokenRepository.save(existing);
            securityAuditService.recordWithExplicitActor(
                    user.getId(), user.getEmail(), null,
                    "REFRESH_EXPIRED", "refresh_token", existing.getId(), user.getId(),
                    "FAILURE", "Refresh token has expired.", httpRequest);
            throw new UnauthorizedException("REFRESH_TOKEN_EXPIRED", "Refresh session has expired. Please sign in again.");
        }

        if (!user.isActive()) {
            refreshTokenRepository.revokeFamily(existing.getFamilyId(), now, "user_inactive");
            securityAuditService.recordWithExplicitActor(
                    user.getId(), user.getEmail(), null,
                    "REFRESH_FAILED", "user", user.getId(), user.getId(),
                    "DENIED", "Refresh rejected because account is inactive or deleted.", httpRequest);
            throw new UnauthorizedException("INVALID_REFRESH_TOKEN", "Refresh session is invalid or expired.");
        }

        List<UserRole> userRoles = userRoleRepository.findByUserIdWithRolesAndPermissions(user.getId());
        if (userRoles.isEmpty()) {
            refreshTokenRepository.revokeFamily(existing.getFamilyId(), now, "no_roles");
            throw new UnauthorizedException("INVALID_REFRESH_TOKEN", "Refresh session is invalid or expired.");
        }

        String newRawRefreshToken = tokenHashingService.generateOpaqueToken();
        RefreshToken replacement = createRefreshTokenEntity(user, existing.getFamilyId(), newRawRefreshToken, now, httpRequest);
        replacement = refreshTokenRepository.save(replacement);

        existing.setRevokedAt(now);
        existing.setRevokedReason("rotated");
        existing.setReplacedById(replacement.getId());
        refreshTokenRepository.save(existing);

        user.setLastActiveAt(now);
        userRepository.save(user);

        AuthTokenResponse response = buildAuthTokenResponse(user, userRoles);
        ResponseCookie cookie = refreshCookieService.buildRefreshCookie(newRawRefreshToken);

        securityAuditService.recordWithExplicitActorInTransaction(
                user.getId(), user.getEmail(), userRoles.getFirst().getRole().getCode(),
                "TOKEN_REFRESHED", "refresh_token", replacement.getId(), user.getId(),
                "SUCCESS", "Refresh token rotated and new access token issued.", httpRequest);

        return new AuthSessionResult(response, cookie);
    }

    @Transactional
    public ResponseCookie logout(String rawRefreshToken, HttpServletRequest httpRequest) {
        validateOriginForCookieAuth(httpRequest);

        if (rawRefreshToken != null && !rawRefreshToken.isBlank()) {
            String tokenHash = tokenHashingService.sha256Hex(rawRefreshToken);
            refreshTokenRepository.findByTokenHashForUpdate(tokenHash).ifPresent(token -> {
                Instant now = Instant.now();
                refreshTokenRepository.revokeFamily(token.getFamilyId(), now, "logout");
                User user = token.getUser();
                securityAuditService.recordWithExplicitActorInTransaction(
                        user.getId(), user.getEmail(), null,
                        "LOGOUT", "refresh_token", token.getId(), user.getId(),
                        "SUCCESS", "Staff member signed out and refresh token family revoked.", httpRequest);
            });
        }
        return refreshCookieService.buildClearCookie();
    }

    @Transactional(readOnly = true)
    public CurrentUserResponse getCurrentUser(AuthenticatedUser principal) {
        User user = userRepository.findByIdAndDeletedAtIsNull(principal.getId())
                .orElseThrow(() -> new UnauthorizedException("AUTHENTICATION_REQUIRED", "Authentication is required."));
        if (!user.isActive()) {
            throw new UnauthorizedException("AUTHENTICATION_REQUIRED", "Account is no longer active.");
        }
        List<UserRole> userRoles = userRoleRepository.findByUserIdWithRolesAndPermissions(user.getId());
        return userRbacMapper.toCurrentUserResponse(user, userRoles);
    }

    @Transactional(noRollbackFor = BadRequestException.class)
    public ResponseCookie changePassword(
            AuthenticatedUser principal,
            ChangePasswordRequest request,
            HttpServletRequest httpRequest
    ) {
        User user = userRepository.findByIdForUpdate(principal.getId())
                .orElseThrow(() -> new UnauthorizedException("AUTHENTICATION_REQUIRED", "Authentication is required."));

        if (!user.isActive() || user.getPasswordHash() == null) {
            throw new UnauthorizedException("AUTHENTICATION_REQUIRED", "Account is no longer active.");
        }

        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            securityAuditService.recordForCurrentActor(
                    "PASSWORD_CHANGE_FAILED", "user", user.getId(), user.getId(),
                    "FAILURE", "Current password verification failed.", httpRequest);
            throw new BadRequestException("INVALID_CURRENT_PASSWORD", "Current password is incorrect.");
        }

        if (passwordEncoder.matches(request.newPassword(), user.getPasswordHash())) {
            throw new BadRequestException(
                    "PASSWORD_REUSE_NOT_ALLOWED",
                    "New password must be different from your current password.");
        }

        Instant now = Instant.now();
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        user.setTokenVersion(user.getTokenVersion() + 1);
        userRepository.save(user);

        refreshTokenRepository.revokeAllForUser(user.getId(), now, "password_changed");

        securityAuditService.recordForCurrentActorInTransaction(
                "PASSWORD_CHANGED", "user", user.getId(), user.getId(),
                "SUCCESS", "Password changed and all active sessions invalidated.", httpRequest);

        return refreshCookieService.buildClearCookie();
    }

    private void handleFailedPasswordAttempt(User user, Instant now, HttpServletRequest httpRequest) {
        int maxAttempts = Math.max(3, authSecurityProperties.maxFailedLoginAttempts());
        long lockoutMinutes = Math.max(5, authSecurityProperties.lockoutDurationMinutes());
        int attempts = user.getFailedLoginAttempts() + 1;
        user.setFailedLoginAttempts(attempts);

        String eventType = "LOGIN_FAILED";
        String summary = "Invalid password supplied.";
        if (attempts >= maxAttempts) {
            user.setLockedUntil(now.plus(lockoutMinutes, ChronoUnit.MINUTES));
            eventType = "ACCOUNT_LOCKED";
            summary = "Account temporarily locked after repeated failed login attempts.";
        }
        userRepository.save(user);

        securityAuditService.recordWithExplicitActor(
                user.getId(), user.getEmail(), null,
                eventType, "user", user.getId(), user.getId(),
                "FAILURE", summary, httpRequest);
    }

    private AuthSessionResult issueSession(
            User user,
            List<UserRole> userRoles,
            String familyId,
            Instant now,
            HttpServletRequest httpRequest
    ) {
        String rawRefreshToken = tokenHashingService.generateOpaqueToken();
        RefreshToken refreshToken = createRefreshTokenEntity(user, familyId, rawRefreshToken, now, httpRequest);
        refreshTokenRepository.save(refreshToken);

        AuthTokenResponse response = buildAuthTokenResponse(user, userRoles);
        ResponseCookie cookie = refreshCookieService.buildRefreshCookie(rawRefreshToken);
        return new AuthSessionResult(response, cookie);
    }

    private RefreshToken createRefreshTokenEntity(
            User user,
            String familyId,
            String rawRefreshToken,
            Instant now,
            HttpServletRequest httpRequest
    ) {
        RefreshToken entity = new RefreshToken();
        entity.setUser(user);
        entity.setFamilyId(familyId);
        entity.setTokenHash(tokenHashingService.sha256Hex(rawRefreshToken));
        entity.setExpiresAt(now.plus(jwtProperties.refreshTokenExpirationDays(), ChronoUnit.DAYS));
        entity.setIpAddress(RequestMetadataUtil.extractIpAddress(httpRequest));
        entity.setUserAgent(RequestMetadataUtil.extractUserAgent(httpRequest));
        entity.setCreatedAt(now);
        return entity;
    }

    private AuthTokenResponse buildAuthTokenResponse(User user, List<UserRole> userRoles) {
        Set<String> roleCodes = new LinkedHashSet<>();
        Set<String> permissionCodes = new LinkedHashSet<>();
        for (UserRole ur : userRoles) {
            Role role = ur.getRole();
            roleCodes.add(role.getCode());
            for (Permission permission : role.getPermissions()) {
                permissionCodes.add(permission.getCode());
            }
        }
        JwtService.IssuedAccessToken accessToken = jwtService.issueAccessToken(
                user.getId(),
                user.getEmail(),
                user.getTokenVersion(),
                List.copyOf(roleCodes),
                List.copyOf(permissionCodes));
        CurrentUserResponse currentUser = userRbacMapper.toCurrentUserResponse(user, userRoles);
        return new AuthTokenResponse(
                accessToken.token(),
                "Bearer",
                accessToken.expiresInSeconds(),
                accessToken.expiresAt(),
                currentUser);
    }

    private void validateOriginForCookieAuth(HttpServletRequest httpRequest) {
        if (!RequestMetadataUtil.isAllowedOriginIfPresent(httpRequest, appProperties)) {
            securityAuditService.recordWithExplicitActor(
                    null, null, null,
                    "CSRF_ORIGIN_REJECTED", "auth", null, null,
                    "DENIED", "Cookie-authenticated request rejected due to disallowed Origin header.", httpRequest);
            throw new ForbiddenException("INVALID_ORIGIN", "Request origin is not permitted.");
        }
    }

    public record AuthSessionResult(AuthTokenResponse body, ResponseCookie refreshCookie) {
    }
}
