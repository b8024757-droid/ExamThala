package com.examthala.dto;

import java.time.Instant;

/**
 * Explicit manual out-of-band invitation response.
 * No email provider is configured in Phase 2, so the single-use token is returned once
 * for secure administrative delivery to the invited staff member.
 */
public record InviteStaffResponse(
        AdminUserResponse user,
        String invitationId,
        String invitationToken,
        Instant expiresAt,
        String deliveryMode,
        String notice
) {
}
