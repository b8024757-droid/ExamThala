package com.examthala.dto;

import java.time.Instant;
import java.util.List;

/**
 * Authenticated staff identity matching frontend AdminUser fields plus RBAC details.
 * Never includes passwordHash or refresh token hashes.
 */
public record CurrentUserResponse(
        String id,
        String displayName,
        String avatarInitial,
        String email,
        String status,
        String roleId,
        String roleCode,
        String roleName,
        List<String> roles,
        List<String> permissions,
        Instant lastActiveAt
) {
}
