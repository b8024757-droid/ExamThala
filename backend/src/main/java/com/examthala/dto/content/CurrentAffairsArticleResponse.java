package com.examthala.dto.content;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record CurrentAffairsArticleResponse(
        String id,
        String slug,
        String title,
        String tamilTitle,
        String topic,
        List<String> examRelevance,
        LocalDate publishedDate,
        int readTimeMinutes,
        String summary,
        List<String> bodyParagraphs,
        String tamilSummary,
        List<String> keyTakeaways,
        String editorialStatus,
        Instant updatedAt
) {
}
