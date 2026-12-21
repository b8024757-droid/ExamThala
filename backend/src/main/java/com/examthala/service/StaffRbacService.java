package com.examthala.service;

import com.examthala.dto.AcceptInvitationRequest;
import com.examthala.dto.AdminRoleResponse;
import com.examthala.dto.AdminUserResponse;
import com.examthala.dto.InviteStaffRequest;
import com.examthala.dto.InviteStaffResponse;
import com.examthala.dto.PagedResponse;
import com.examthala.dto.PermissionResponse;
import com.examthala.dto.SecurityAuditEventResponse;
import com.examthala.dto.UpdateRolePermissionsRequest;
import com.examthala.dto.UpdateUserRoleRequest;
import com.examthala.dto.UpdateUserStatusRequest;
import com.examthala.entity.Permission;
import com.examthala.entity.Role;
import com.examthala.entity.SecurityAuditEvent;
import com.examthala.entity.StaffInvitation;
import com.examthala.entity.User;
import com.examthala.entity.UserRole;
import com.examthala.entity.UserStatus;
import com.examthala.exception.BadRequestException;
import com.examthala.exception.ConflictException;
import com.examthala.exception.ForbiddenException;
import com.examthala.exception.ResourceNotFoundException;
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
import com.examthala.validation.StrongPasswordValidator;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Staff account lifecycle, invitation onboarding, RBAC role & permission management,
 * and read-only security audit event queries.
 */
@Service
public class StaffRbacService {

    public static final String SUPER_ADMIN_ROLE_CODE = "SUPER_ADMIN";
    public static final String USERS_MANAGE_PERMISSION = "users:manage";
    public static final String DELIVERY_MODE_MANUAL = "MANUAL_OUT_OF_BAND";

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PermissionRepository permissionRepository;
    private final UserRoleRepository userRoleRepository;
    private final StaffInvitationRepository invitationRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final SecurityAuditEventRepository securityAuditEventRepository;
    private final TokenHashingService tokenHashingService;
    private final PasswordEncoder passwordEncoder;
    private final AuthSecurityProperties authSecurityProperties;
    private final UserRbacMapper mapper;
    private final SecurityAuditService securityAuditService;

    public StaffRbacService(
            UserRepository userRepository,
            RoleRepository roleRepository,
            PermissionRepository permissionRepository,
            UserRoleRepository userRoleRepository,
            StaffInvitationRepository invitationRepository,
            RefreshTokenRepository refreshTokenRepository,
            SecurityAuditEventRepository securityAuditEventRepository,
            TokenHashingService tokenHashingService,
            PasswordEncoder passwordEncoder,
            AuthSecurityProperties authSecurityProperties,
            UserRbacMapper mapper,
            SecurityAuditService securityAuditService
    ) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.permissionRepository = permissionRepository;
        this.userRoleRepository = userRoleRepository;
        this.invitationRepository = invitationRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.securityAuditEventRepository = securityAuditEventRepository;
        this.tokenHashingService = tokenHashingService;
        this.passwordEncoder = passwordEncoder;
        this.authSecurityProperties = authSecurityProperties;
        this.mapper = mapper;
        this.securityAuditService = securityAuditService;
    }

    @Transactional(readOnly = true)
    public List<AdminUserResponse> listStaff() {
        List<User> users = userRepository.findAllByDeletedAtIsNullOrderByCreatedAtDesc();
        if (users.isEmpty()) {
            return List.of();
        }
        List<String> userIds = users.stream().map(User::getId).toList();
        Map<String, List<UserRole>> rolesByUserId = userRoleRepository
                .findByUserIdInWithRolesAndPermissions(userIds)
                .stream()
                .collect(Collectors.groupingBy(ur -> ur.getUser().getId()));

        return users.stream()
                .map(user -> {
                    boolean pendingInvite = !invitationRepository
                            .findByUserIdAndAcceptedAtIsNullAndRevokedAtIsNull(user.getId())
                            .isEmpty();
                    return mapper.toAdminUserResponse(
                            user,
                            rolesByUserId.getOrDefault(user.getId(), List.of()),
                            pendingInvite);
                })
                .toList();
    }

    @Transactional(readOnly = true)
    public AdminUserResponse getStaff(String userId) {
        User user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new ResourceNotFoundException("USER_NOT_FOUND", "Staff member not found."));
        List<UserRole> roles = userRoleRepository.findByUserIdWithRolesAndPermissions(userId);
        boolean pendingInvite = !invitationRepository
                .findByUserIdAndAcceptedAtIsNullAndRevokedAtIsNull(userId)
                .isEmpty();
        return mapper.toAdminUserResponse(user, roles, pendingInvite);
    }

    @Transactional
    public InviteStaffResponse inviteStaff(
            AuthenticatedUser actor,
            InviteStaffRequest request,
            HttpServletRequest httpRequest
    ) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ConflictException("EMAIL_ALREADY_EXISTS", "A staff account with this email already exists.");
        }

        Role targetRole = roleRepository.findByIdWithPermissions(request.roleId().trim())
                .orElseThrow(() -> new ResourceNotFoundException("ROLE_NOT_FOUND", "Selected role was not found."));

        if (SUPER_ADMIN_ROLE_CODE.equals(targetRole.getCode()) && !actor.hasRole(SUPER_ADMIN_ROLE_CODE)) {
            securityAuditService.recordForCurrentActor(
                    "PRIVILEGE_ESCALATION_BLOCKED", "role", targetRole.getId(), null,
                    "DENIED", "Non-Super-Admin attempted to invite user as SUPER_ADMIN.", httpRequest);
            throw new ForbiddenException(
                    "PRIVILEGE_ESCALATION_DENIED",
                    "Only a Super Admin can invite users to the Super Admin role.");
        }

        String displayName = request.displayName().trim();
        User newUser = new User();
        newUser.setDisplayName(displayName);
        newUser.setAvatarInitial(deriveAvatarInitial(displayName));
        newUser.setEmail(normalizedEmail);
        newUser.setPasswordHash(null);
        newUser.setStatusEnum(UserStatus.INVITED);
        newUser.setFailedLoginAttempts(0);
        newUser.setTokenVersion(0);
        newUser = userRepository.save(newUser);

        User inviter = userRepository.findById(actor.getId()).orElse(null);
        UserRole assignment = new UserRole(newUser, targetRole, true, inviter);
        userRoleRepository.save(assignment);

        long expirationHours = Math.max(1, authSecurityProperties.invitationExpirationHours());
        Instant expiresAt = Instant.now().plus(expirationHours, ChronoUnit.HOURS);
        String rawInvitationToken = tokenHashingService.generateOpaqueToken();

        StaffInvitation invitation = new StaffInvitation();
        invitation.setUser(newUser);
        invitation.setRole(targetRole);
        invitation.setTokenHash(tokenHashingService.sha256Hex(rawInvitationToken));
        invitation.setExpiresAt(expiresAt);
        invitation.setInvitedBy(inviter);
        invitation.setDeliveryMode(DELIVERY_MODE_MANUAL);
        invitation = invitationRepository.save(invitation);

        securityAuditService.recordForCurrentActor(
                "STAFF_INVITED", "user", newUser.getId(), newUser.getId(),
                "SUCCESS",
                "Invited staff member with role " + targetRole.getCode() + " (" + DELIVERY_MODE_MANUAL + ").",
                httpRequest);

        AdminUserResponse userResponse = mapper.toAdminUserResponse(newUser, List.of(assignment), true);
        return new InviteStaffResponse(
                userResponse,
                invitation.getId(),
                rawInvitationToken,
                expiresAt,
                DELIVERY_MODE_MANUAL,
                "Email delivery is not configured. Share this single-use invitation token securely out-of-band; it will not be shown again."
        );
    }

    @Transactional
    public AdminUserResponse acceptInvitation(AcceptInvitationRequest request, HttpServletRequest httpRequest) {
        if (!StrongPasswordValidator.isStrong(request.password())) {
            throw new BadRequestException(
                    "WEAK_PASSWORD",
                    "Password must be 12-128 characters and include uppercase, lowercase, numeric, and special characters.");
        }

        Instant now = Instant.now();
        String tokenHash = tokenHashingService.sha256Hex(request.token().trim());
        StaffInvitation invitation = invitationRepository.findByTokenHashForUpdate(tokenHash)
                .orElseThrow(() -> new BadRequestException("INVALID_INVITATION", "Invitation token is invalid or expired."));

        if (invitation.getAcceptedAt() != null) {
            throw new ConflictException("INVITATION_ALREADY_USED", "This invitation has already been accepted.");
        }
        if (invitation.getRevokedAt() != null) {
            throw new BadRequestException("INVALID_INVITATION", "Invitation token is invalid or has been revoked.");
        }
        if (invitation.getExpiresAt().isBefore(now)) {
            throw new BadRequestException("INVALID_INVITATION", "Invitation token has expired.");
        }

        User user = userRepository.findByIdForUpdate(invitation.getUser().getId())
                .orElseThrow(() -> new BadRequestException("INVALID_INVITATION", "Associated staff account is unavailable."));

        if (user.getStatusEnum() != UserStatus.INVITED) {
            throw new ConflictException("INVITATION_NOT_APPLICABLE", "This account is no longer in invited status.");
        }

        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setStatusEnum(UserStatus.ACTIVE);
        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        user.setLastActiveAt(now);
        userRepository.save(user);

        invitation.setAcceptedAt(now);
        invitationRepository.save(invitation);
        invitationRepository.revokePendingForUser(user.getId(), now);

        List<UserRole> roles = userRoleRepository.findByUserIdWithRolesAndPermissions(user.getId());
        String roleCode = roles.isEmpty() ? null : roles.getFirst().getRole().getCode();

        securityAuditService.recordWithExplicitActor(
                user.getId(), user.getEmail(), roleCode,
                "INVITATION_ACCEPTED", "user", user.getId(), user.getId(),
                "SUCCESS", "Invited staff account activated.", httpRequest);

        return mapper.toAdminUserResponse(user, roles, false);
    }

    @Transactional
    public void revokePendingInvitations(String userId, HttpServletRequest httpRequest) {
        User user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new ResourceNotFoundException("USER_NOT_FOUND", "Staff member not found."));
        int revokedCount = invitationRepository.revokePendingForUser(user.getId(), Instant.now());
        if (revokedCount == 0) {
            throw new ConflictException("NO_PENDING_INVITATION", "No pending invitations found for this staff member.");
        }
        securityAuditService.recordForCurrentActor(
                "INVITATION_REVOKED", "user", user.getId(), user.getId(),
                "SUCCESS", "Revoked " + revokedCount + " pending staff invitation(s).", httpRequest);
    }

    @Transactional
    public AdminUserResponse updateUserRole(
            AuthenticatedUser actor,
            String userId,
            UpdateUserRoleRequest request,
            HttpServletRequest httpRequest
    ) {
        User user = userRepository.findByIdForUpdate(userId)
                .orElseThrow(() -> new ResourceNotFoundException("USER_NOT_FOUND", "Staff member not found."));

        Role targetRole = roleRepository.findByIdWithPermissions(request.roleId().trim())
                .orElseThrow(() -> new ResourceNotFoundException("ROLE_NOT_FOUND", "Selected role was not found."));

        List<UserRole> currentRoles = userRoleRepository.findByUserIdWithRolesAndPermissions(user.getId());
        boolean currentlySuperAdmin = currentRoles.stream()
                .anyMatch(ur -> SUPER_ADMIN_ROLE_CODE.equals(ur.getRole().getCode()));
        boolean targetIsSuperAdmin = SUPER_ADMIN_ROLE_CODE.equals(targetRole.getCode());

        if ((currentlySuperAdmin || targetIsSuperAdmin) && !actor.hasRole(SUPER_ADMIN_ROLE_CODE)) {
            securityAuditService.recordForCurrentActor(
                    "PRIVILEGE_ESCALATION_BLOCKED", "user", user.getId(), user.getId(),
                    "DENIED", "Non-Super-Admin attempted to modify or assign SUPER_ADMIN role.", httpRequest);
            throw new ForbiddenException(
                    "PRIVILEGE_ESCALATION_DENIED",
                    "Only a Super Admin can assign or remove the Super Admin role.");
        }

        if (currentlySuperAdmin && !targetIsSuperAdmin && user.isActive()) {
            ensureNotLastActiveSuperAdmin(user.getId());
        }

        userRoleRepository.deleteByUserId(user.getId());
        userRoleRepository.flush();

        User assignedBy = userRepository.findById(actor.getId()).orElse(null);
        UserRole updatedRole = new UserRole(user, targetRole, true, assignedBy);
        userRoleRepository.save(updatedRole);

        // Immediately invalidate existing JWTs and refresh sessions on permission/role change.
        user.setTokenVersion(user.getTokenVersion() + 1);
        userRepository.save(user);
        refreshTokenRepository.revokeAllForUser(user.getId(), Instant.now(), "role_changed");

        securityAuditService.recordForCurrentActor(
                "USER_ROLE_UPDATED", "user", user.getId(), user.getId(),
                "SUCCESS", "Updated role to " + targetRole.getCode() + " and invalidated active sessions.", httpRequest);

        boolean pendingInvite = !invitationRepository
                .findByUserIdAndAcceptedAtIsNullAndRevokedAtIsNull(user.getId())
                .isEmpty();
        return mapper.toAdminUserResponse(user, List.of(updatedRole), pendingInvite);
    }

    @Transactional
    public AdminUserResponse updateUserStatus(
            AuthenticatedUser actor,
            String userId,
            UpdateUserStatusRequest request,
            HttpServletRequest httpRequest
    ) {
        User user = userRepository.findByIdForUpdate(userId)
                .orElseThrow(() -> new ResourceNotFoundException("USER_NOT_FOUND", "Staff member not found."));

        UserStatus targetStatus = UserStatus.fromValue(request.status());
        if (targetStatus == UserStatus.INVITED) {
            throw new BadRequestException("INVALID_STATUS_TRANSITION", "Cannot manually transition account back to invited.");
        }
        if (user.getStatusEnum() == UserStatus.INVITED && targetStatus == UserStatus.ACTIVE) {
            throw new ConflictException(
                    "INVITATION_ACCEPTANCE_REQUIRED",
                    "Invited accounts must complete invitation acceptance before becoming active.");
        }

        List<UserRole> roles = userRoleRepository.findByUserIdWithRolesAndPermissions(user.getId());
        boolean isSuperAdmin = roles.stream().anyMatch(ur -> SUPER_ADMIN_ROLE_CODE.equals(ur.getRole().getCode()));

        if (isSuperAdmin && !actor.hasRole(SUPER_ADMIN_ROLE_CODE)) {
            throw new ForbiddenException(
                    "PRIVILEGE_ESCALATION_DENIED",
                    "Only a Super Admin can change the status of a Super Admin account.");
        }

        if (targetStatus == UserStatus.SUSPENDED) {
            if (actor.getId().equals(user.getId())) {
                throw new ConflictException("SELF_SUSPENSION_BLOCKED", "You cannot suspend your own account.");
            }
            if (isSuperAdmin && user.isActive()) {
                ensureNotLastActiveSuperAdmin(user.getId());
            }
            user.setStatusEnum(UserStatus.SUSPENDED);
            user.setTokenVersion(user.getTokenVersion() + 1);
            userRepository.save(user);
            refreshTokenRepository.revokeAllForUser(user.getId(), Instant.now(), "account_suspended");
        } else {
            user.setStatusEnum(UserStatus.ACTIVE);
            user.setFailedLoginAttempts(0);
            user.setLockedUntil(null);
            userRepository.save(user);
        }

        securityAuditService.recordForCurrentActor(
                "USER_STATUS_UPDATED", "user", user.getId(), user.getId(),
                "SUCCESS", "Account status updated to " + targetStatus.getValue() + ".", httpRequest);

        boolean pendingInvite = !invitationRepository
                .findByUserIdAndAcceptedAtIsNullAndRevokedAtIsNull(user.getId())
                .isEmpty();
        return mapper.toAdminUserResponse(user, roles, pendingInvite);
    }

    @Transactional(readOnly = true)
    public List<AdminRoleResponse> listRoles() {
        return roleRepository.findAllWithPermissions().stream()
                .map(mapper::toAdminRoleResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<PermissionResponse> listPermissions() {
        return permissionRepository.findAllByOrderByModuleAscCodeAsc().stream()
                .map(mapper::toPermissionResponse)
                .toList();
    }

    @Transactional
    public AdminRoleResponse updateRolePermissions(
            AuthenticatedUser actor,
            String roleId,
            UpdateRolePermissionsRequest request,
            HttpServletRequest httpRequest
    ) {
        if (!actor.hasRole(SUPER_ADMIN_ROLE_CODE)) {
            securityAuditService.recordForCurrentActor(
                    "PRIVILEGE_ESCALATION_BLOCKED", "role", roleId, null,
                    "DENIED", "Non-Super-Admin attempted to update role permissions.", httpRequest);
            throw new ForbiddenException(
                    "PRIVILEGE_ESCALATION_DENIED",
                    "Only a Super Admin can modify role permission assignments.");
        }

        Role role = roleRepository.findByIdWithPermissions(roleId.trim())
                .orElseThrow(() -> new ResourceNotFoundException("ROLE_NOT_FOUND", "Role not found."));

        Set<String> requestedCodes = request.permissionCodes().stream()
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .collect(Collectors.toSet());

        if (requestedCodes.isEmpty()) {
            throw new BadRequestException("EMPTY_PERMISSIONS", "A role must have at least one valid permission.");
        }

        if (SUPER_ADMIN_ROLE_CODE.equals(role.getCode()) && !requestedCodes.contains(USERS_MANAGE_PERMISSION)) {
            throw new ConflictException(
                    "LOCKOUT_PREVENTION",
                    "Cannot remove '" + USERS_MANAGE_PERMISSION + "' from the SUPER_ADMIN role.");
        }

        List<Permission> matched = permissionRepository.findByCodeIn(requestedCodes);
        Set<String> matchedCodes = matched.stream().map(Permission::getCode).collect(Collectors.toSet());
        Set<String> unknownCodes = new HashSet<>(requestedCodes);
        unknownCodes.removeAll(matchedCodes);
        if (!unknownCodes.isEmpty()) {
            throw new BadRequestException(
                    "UNKNOWN_PERMISSION",
                    "Unknown permission code(s): " + String.join(", ", unknownCodes));
        }

        role.setPermissions(new HashSet<>(matched));
        role = roleRepository.save(role);

        // Invalidate active sessions for every user holding this role.
        List<String> affectedUserIds = userRoleRepository.findUserIdsByRoleId(role.getId());
        if (!affectedUserIds.isEmpty()) {
            userRepository.incrementTokenVersionForUsers(affectedUserIds);
            refreshTokenRepository.revokeAllForUsers(affectedUserIds, Instant.now(), "permissions_changed");
        }

        securityAuditService.recordForCurrentActor(
                "ROLE_PERMISSIONS_UPDATED", "role", role.getId(), null,
                "SUCCESS",
                "Updated permissions for role " + role.getCode() + " (" + matched.size() + " permissions) and invalidated affected sessions.",
                httpRequest);

        return mapper.toAdminRoleResponse(role);
    }

    @Transactional(readOnly = true)
    public PagedResponse<SecurityAuditEventResponse> listSecurityEvents(String eventType, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(100, Math.max(1, size));
        PageRequest pageable = PageRequest.of(safePage, safeSize);

        Page<SecurityAuditEvent> events;
        if (eventType != null && !eventType.isBlank()) {
            events = securityAuditEventRepository.findByEventTypeOrderByCreatedAtDesc(eventType.trim(), pageable);
        } else {
            events = securityAuditEventRepository.findAllByOrderByCreatedAtDesc(pageable);
        }

        return new PagedResponse<>(
                events.getContent().stream().map(mapper::toSecurityAuditEventResponse).toList(),
                events.getNumber(),
                events.getSize(),
                events.getTotalElements(),
                events.getTotalPages());
    }

    private void ensureNotLastActiveSuperAdmin(String targetUserId) {
        long activeSuperAdmins = userRoleRepository.countActiveUsersByRoleCode(SUPER_ADMIN_ROLE_CODE);
        if (activeSuperAdmins <= 1) {
            throw new ConflictException(
                    "LAST_SUPER_ADMIN",
                    "Cannot remove or suspend the last active Super Admin account.");
        }
    }

    private String deriveAvatarInitial(String displayName) {
        int codePoint = displayName.codePointAt(0);
        String initial = new String(Character.toChars(codePoint)).toUpperCase(Locale.ROOT);
        return initial.length() <= 8 ? initial : initial.substring(0, 8);
    }
}
