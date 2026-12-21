package com.examthala.dto.content;

import java.time.Instant;

public record ApprovalQueueItemResponse(
        String entityType,
        String id,
        String title,
        String editorialStatus,
        Instant updatedAt,
        String contextLabel
) {
}
