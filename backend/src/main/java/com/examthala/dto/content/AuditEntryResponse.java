package com.examthala.dto.content;

import java.time.Instant;

/**
 * Matches frontend AuditEntry contract in src/types/models.ts.
 */
public record AuditEntryResponse(
        String id,
        String actorName,
        String actorRole,
        String action,
        String entityType,
        String entityTitle,
        String summary,
        Instant timestamp
) {
}
