package com.examthala.dto.cbt;

import java.util.List;

/**
 * Payload returned when resuming an existing anonymous CBT attempt.
 * Excludes the raw attemptToken because the caller already supplied it via X-Attempt-Token.
 */
public record ResumeAttemptResponse(
    TestAttemptDto attempt,
    PublicMockTestResponse test,
    List<PublicQuestionPayloadResponse> questions
) {}
