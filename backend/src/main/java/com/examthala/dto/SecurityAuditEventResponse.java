package com.examthala.dto;

import java.time.Instant;

public record SecurityAuditEventResponse(
        String id,
        String actorUserId,
        String actorEmail,
        String actorRole,
        String targetUserId,
        String eventType,
        String entityType,
        String entityId,
        String outcome,
        String summary,
        String ipAddress,
        String userAgent,
        String correlationId,
        Instant createdAt
) {
}
