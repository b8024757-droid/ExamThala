package com.examthala.dto.content;

import java.util.List;

/**
 * Public global search payload for Phase 3 content modules.
 * Excludes mockTests until Phase 5 implementation.
 */
public record PublicSearchResponse(
        String query,
        List<ExaminationResponse> examinations,
        List<NotificationResponse> notifications,
        List<StudyResourceResponse> studyResources,
        List<CurrentAffairsArticleResponse> currentAffairs,
        List<SyllabusResponse> syllabi
) {
}
