package com.examthala.dto.content;

import java.time.Instant;

public record EditorialReviewResponse(
        String id,
        String entityType,
        String entityId,
        String entityTitle,
        String fromStatus,
        String toStatus,
        String reviewComment,
        String reviewerUserId,
        String reviewerName,
        String reviewerRole,
        Instant createdAt
) {
}
