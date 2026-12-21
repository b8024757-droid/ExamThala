package com.examthala.dto.content;

import java.time.Instant;

public record RecruitingBodyResponse(
        String id,
        String slug,
        String acronym,
        String name,
        String tamilName,
        String jurisdiction,
        String stateName,
        String officialPortalUrl,
        String editorialStatus,
        Instant updatedAt
) {
}
