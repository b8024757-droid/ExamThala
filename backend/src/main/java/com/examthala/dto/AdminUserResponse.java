package com.examthala.dto;

import java.time.Instant;
import java.util.List;

/**
 * Staff member representation aligned with frontend AdminUser model.
 */
public record AdminUserResponse(
        String id,
        String displayName,
        String avatarInitial,
        String email,
        String roleId,
        String roleCode,
        String roleName,
        List<String> roles,
        String status,
        Instant lastActiveAt,
        Instant createdAt,
        Instant updatedAt,
        boolean hasPendingInvitation
) {
}
