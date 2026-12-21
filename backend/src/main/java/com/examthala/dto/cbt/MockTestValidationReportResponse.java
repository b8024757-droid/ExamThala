package com.examthala.dto.cbt;

import java.util.List;

public record MockTestValidationReportResponse(
        boolean isValidToPublish,
        int totalQuestions,
        int verifiedQuestions,
        int missingAnswersCount,
        int incompleteQuestionsCount,
        int extractionErrorsCount,
        int duplicateWarningsCount,
        List<String> blockingReasons,
        List<String> warnings
) {
}
