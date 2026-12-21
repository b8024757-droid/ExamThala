package com.examthala.dto.content;

import java.time.Instant;

public record CategoryResponse(
        String id,
        String slug,
        String name,
        String tamilName,
        String description,
        String iconName,
        int displayOrder,
        String editorialStatus,
        Instant updatedAt
) {
}
