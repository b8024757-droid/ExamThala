package com.examthala.service;

import com.examthala.entity.BootstrapLock;
import com.examthala.entity.Role;
import com.examthala.entity.User;
import com.examthala.entity.UserRole;
import com.examthala.entity.UserStatus;
import com.examthala.exception.BadRequestException;
import com.examthala.exception.ConflictException;
import com.examthala.repository.BootstrapLockRepository;
import com.examthala.repository.RoleRepository;
import com.examthala.repository.UserRepository;
import com.examthala.repository.UserRoleRepository;
import com.examthala.validation.StrongPasswordValidator;
import java.time.Instant;
import java.util.Locale;
import java.util.regex.Pattern;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Concurrency-safe, one-time initial Super Admin provisioning service.
 * Enforces no default passwords, no repeated execution, and atomic lock protection
 * via the bootstrap_locks table row ('super_admin_bootstrap').
 */
@Service
public class SuperAdminBootstrapService {

    public static final String SUPER_ADMIN_ROLE_CODE = "SUPER_ADMIN";
    private static final Pattern SIMPLE_EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");

    private final BootstrapLockRepository bootstrapLockRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final UserRoleRepository userRoleRepository;
    private final PasswordEncoder passwordEncoder;
    private final SecurityAuditService securityAuditService;

    public SuperAdminBootstrapService(
            BootstrapLockRepository bootstrapLockRepository,
            UserRepository userRepository,
            RoleRepository roleRepository,
            UserRoleRepository userRoleRepository,
            PasswordEncoder passwordEncoder,
            SecurityAuditService securityAuditService
    ) {
        this.bootstrapLockRepository = bootstrapLockRepository;
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.userRoleRepository = userRoleRepository;
        this.passwordEncoder = passwordEncoder;
        this.securityAuditService = securityAuditService;
    }

    @Transactional
    public User bootstrapInitialSuperAdmin(String displayName, String email, String rawPassword) {
        validateInputs(displayName, email, rawPassword);
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        String trimmedName = displayName.trim();

        BootstrapLock lock = bootstrapLockRepository.findByLockNameForUpdate(BootstrapLock.SUPER_ADMIN_LOCK)
                .orElseThrow(() -> new IllegalStateException(
                        "Bootstrap lock row '" + BootstrapLock.SUPER_ADMIN_LOCK + "' is missing. Ensure Flyway V3 migration ran."));

        if (lock.getCompletedAt() != null) {
            throw new ConflictException(
                    "BOOTSTRAP_ALREADY_COMPLETED",
                    "Initial Super Admin bootstrap has already been completed.");
        }

        if (userRoleRepository.countActiveUsersByRoleCode(SUPER_ADMIN_ROLE_CODE) > 0) {
            throw new ConflictException(
                    "SUPER_ADMIN_ALREADY_EXISTS",
                    "An active Super Admin account already exists.");
        }

        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ConflictException(
                    "EMAIL_ALREADY_EXISTS",
                    "A user with the specified email already exists.");
        }

        Role superAdminRole = roleRepository.findByCode(SUPER_ADMIN_ROLE_CODE)
                .orElseThrow(() -> new IllegalStateException(
                        "Role '" + SUPER_ADMIN_ROLE_CODE + "' is missing. Ensure Flyway V2 migration ran."));

        Instant now = Instant.now();
        User user = new User();
        user.setDisplayName(trimmedName);
        user.setAvatarInitial(deriveAvatarInitial(trimmedName));
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        user.setStatusEnum(UserStatus.ACTIVE);
        user.setFailedLoginAttempts(0);
        user.setTokenVersion(0);
        user = userRepository.saveAndFlush(user);

        UserRole userRole = new UserRole(user, superAdminRole, true);
        userRoleRepository.save(userRole);

        lock.setCompletedAt(now);
        lock.setCompletedByUserId(user.getId());
        bootstrapLockRepository.save(lock);

        securityAuditService.recordWithExplicitActorInTransaction(
                user.getId(), user.getEmail(), SUPER_ADMIN_ROLE_CODE,
                "SUPER_ADMIN_BOOTSTRAPPED", "user", user.getId(), user.getId(),
                "SUCCESS", "Initial Super Admin provisioned via explicit one-time bootstrap.", null);

        return user;
    }

    private void validateInputs(String displayName, String email, String rawPassword) {
        if (displayName == null || displayName.isBlank() || displayName.trim().length() < 2 || displayName.trim().length() > 120) {
            throw new BadRequestException("INVALID_DISPLAY_NAME", "Display name must be between 2 and 120 characters.");
        }
        if (email == null || email.isBlank() || email.trim().length() > 190 || !SIMPLE_EMAIL.matcher(email.trim()).matches()) {
            throw new BadRequestException("INVALID_EMAIL", "A valid email address is required for Super Admin bootstrap.");
        }
        if (!StrongPasswordValidator.isStrong(rawPassword)) {
            throw new BadRequestException(
                    "WEAK_PASSWORD",
                    "Super Admin password must be 12-128 characters and include uppercase, lowercase, numeric, and special characters.");
        }
    }

    private String deriveAvatarInitial(String displayName) {
        int codePoint = displayName.codePointAt(0);
        String initial = new String(Character.toChars(codePoint)).toUpperCase(Locale.ROOT);
        return initial.length() <= 8 ? initial : initial.substring(0, 8);
    }
}
