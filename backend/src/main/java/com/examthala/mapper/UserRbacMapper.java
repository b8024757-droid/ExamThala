package com.examthala.mapper;

import com.examthala.dto.AdminRoleResponse;
import com.examthala.dto.AdminUserResponse;
import com.examthala.dto.CurrentUserResponse;
import com.examthala.dto.PermissionResponse;
import com.examthala.dto.SecurityAuditEventResponse;
import com.examthala.entity.Permission;
import com.examthala.entity.Role;
import com.examthala.entity.SecurityAuditEvent;
import com.examthala.entity.User;
import com.examthala.entity.UserRole;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Component;

/**
 * Maps RBAC and security entities to API DTOs while guaranteeing sensitive fields
 * (password hashes, refresh token hashes, invitation token hashes) are never exposed.
 */
@Component
public class UserRbacMapper {

    public CurrentUserResponse toCurrentUserResponse(User user, List<UserRole> userRoles) {
        Role primary = userRoles.isEmpty() ? null : userRoles.getFirst().getRole();
        Set<String> roleCodes = new LinkedHashSet<>();
        Set<String> permissionCodes = new LinkedHashSet<>();
        for (UserRole ur : userRoles) {
            Role role = ur.getRole();
            roleCodes.add(role.getCode());
            for (Permission permission : role.getPermissions()) {
                permissionCodes.add(permission.getCode());
            }
        }
        return new CurrentUserResponse(
                user.getId(),
                user.getDisplayName(),
                user.getAvatarInitial(),
                user.getEmail(),
                user.getStatus(),
                primary != null ? primary.getId() : null,
                primary != null ? primary.getCode() : null,
                primary != null ? primary.getName() : null,
                List.copyOf(roleCodes),
                List.copyOf(permissionCodes),
                user.getLastActiveAt()
        );
    }

    public AdminUserResponse toAdminUserResponse(User user, List<UserRole> userRoles, boolean hasPendingInvitation) {
        Role primary = userRoles.isEmpty() ? null : userRoles.getFirst().getRole();
        List<String> roleCodes = userRoles.stream()
                .map(ur -> ur.getRole().getCode())
                .distinct()
                .toList();
        return new AdminUserResponse(
                user.getId(),
                user.getDisplayName(),
                user.getAvatarInitial(),
                user.getEmail(),
                primary != null ? primary.getId() : null,
                primary != null ? primary.getCode() : null,
                primary != null ? primary.getName() : null,
                roleCodes,
                user.getStatus(),
                user.getLastActiveAt(),
                user.getCreatedAt(),
                user.getUpdatedAt(),
                hasPendingInvitation
        );
    }

    public AdminRoleResponse toAdminRoleResponse(Role role) {
        List<String> permissions = role.getPermissions().stream()
                .map(Permission::getCode)
                .sorted()
                .toList();
        return new AdminRoleResponse(
                role.getId(),
                role.getCode(),
                role.getName(),
                role.getDescription(),
                role.isSystem(),
                permissions
        );
    }

    public PermissionResponse toPermissionResponse(Permission permission) {
        return new PermissionResponse(
                permission.getId(),
                permission.getCode(),
                formatPermissionName(permission.getCode()),
                permission.getModule(),
                permission.getDescription()
        );
    }

    private String formatPermissionName(String code) {
        if (code == null || code.isBlank()) {
            return "";
        }
        String[] segments = code.trim().split(":");
        StringBuilder formatted = new StringBuilder();
        for (int i = 0; i < segments.length; i++) {
            if (i > 0) {
                formatted.append(": ");
            }
            String[] words = segments[i].split("_");
            for (int j = 0; j < words.length; j++) {
                String word = words[j];
                if (word.isEmpty()) {
                    continue;
                }
                if (j > 0) {
                    formatted.append(' ');
                }
                formatted.append(Character.toUpperCase(word.charAt(0)));
                if (word.length() > 1) {
                    formatted.append(word.substring(1).toLowerCase(java.util.Locale.ROOT));
                }
            }
        }
        return formatted.toString();
    }

    public SecurityAuditEventResponse toSecurityAuditEventResponse(SecurityAuditEvent event) {
        return new SecurityAuditEventResponse(
                event.getId(),
                event.getActorUserId(),
                event.getActorEmail(),
                event.getActorRole(),
                event.getTargetUserId(),
                event.getEventType(),
                event.getEntityType(),
                event.getEntityId(),
                event.getOutcome(),
                event.getSummary(),
                event.getIpAddress(),
                event.getUserAgent(),
                event.getCorrelationId(),
                event.getCreatedAt()
        );
    }
}
