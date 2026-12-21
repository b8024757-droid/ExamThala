package com.examthala.dto.content;

import java.util.List;

public record PublicHomepageResponse(
        List<CategoryResponse> categories,
        List<ExaminationResponse> featuredExaminations,
        List<NotificationResponse> latestNotifications,
        List<StudyResourceResponse> studyResources,
        List<PreparationRoadmapResponse> roadmaps,
        List<CurrentAffairsArticleResponse> currentAffairs
) {
}
