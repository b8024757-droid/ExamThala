package com.examthala.dto.cbt;

import java.util.List;

/**
 * Response returned ONLY when an anonymous learner starts a new attempt.
 * The raw attemptToken is returned once over the response body (never in URLs or logs)
 * and must be supplied in the X-Attempt-Token header on every subsequent attempt request.
 */
public record StartAttemptResponse(
        String attemptToken,
        TestAttemptDto attempt,
        PublicMockTestResponse test,
        List<PublicQuestionPayloadResponse> questions
) {
}
