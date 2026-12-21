package com.examthala.controller;

import com.examthala.config.OpenApiConfig;
import com.examthala.dto.PagedResponse;
import com.examthala.dto.cbt.AttemptResponseDto;
import com.examthala.dto.cbt.DailyPracticeCheckRequest;
import com.examthala.dto.cbt.DailyPracticeCheckResponse;
import com.examthala.dto.cbt.PublicMockTestResponse;
import com.examthala.dto.cbt.PublicQuestionPayloadResponse;
import com.examthala.dto.cbt.QuestionIssueReportRequest;
import com.examthala.dto.cbt.QuestionIssueReportResponse;
import com.examthala.dto.cbt.ResumeAttemptResponse;
import com.examthala.dto.cbt.SaveAttemptResponseRequest;
import com.examthala.dto.cbt.StartAttemptRequest;
import com.examthala.dto.cbt.StartAttemptResponse;
import com.examthala.dto.cbt.SubmitAttemptRequest;
import com.examthala.dto.cbt.TestResultResponse;
import com.examthala.service.CbtAttemptEngineService;
import com.examthala.service.DailyPracticeAndIssueService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Anonymous learner CBT endpoints requiring zero registration or login.
 * Active attempt operations authenticate using the CSPRNG X-Attempt-Token header.
 */
@RestController
@RequestMapping("/api/v1/public")
@Tag(name = "Public CBT & Daily Practice", description = "Published mock tests, anonymous attempt engine, daily practice, and issue reporting.")
public class PublicCbtController {

    private final CbtAttemptEngineService attemptEngineService;
    private final DailyPracticeAndIssueService dailyPracticeAndIssueService;

    public PublicCbtController(
            CbtAttemptEngineService attemptEngineService,
            DailyPracticeAndIssueService dailyPracticeAndIssueService
    ) {
        this.attemptEngineService = attemptEngineService;
        this.dailyPracticeAndIssueService = dailyPracticeAndIssueService;
    }

    @GetMapping("/mock-tests")
    @Operation(summary = "Browse published mock tests")
    public PagedResponse<PublicMockTestResponse> listPublicMockTests(
            @RequestParam(required = false) String examinationId,
            @RequestParam(required = false) String testType,
            @RequestParam(required = false) String difficulty,
            @RequestParam(required = false) String language,
            @RequestParam(required = false) Boolean featured,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "updatedAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir
    ) {
        return attemptEngineService.listPublicMockTests(
                examinationId, testType, difficulty, language, featured, q, page, size, sortBy, sortDir);
    }

    @GetMapping("/mock-tests/{slug}")
    @Operation(summary = "Retrieve public instructions and section summary for a published mock test")
    public PublicMockTestResponse getPublicMockTestBySlug(@PathVariable String slug) {
        return attemptEngineService.getPublicMockTestBySlug(slug);
    }

    @PostMapping("/mock-tests/{mockTestId}/attempts")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Start a new anonymous attempt; returns attemptToken once in response body")
    public StartAttemptResponse startAttempt(
            @PathVariable String mockTestId,
            @Valid @RequestBody StartAttemptRequest request
    ) {
        return attemptEngineService.startAttempt(mockTestId, request);
    }

    @GetMapping("/attempts/{attemptId}")
    @SecurityRequirement(name = OpenApiConfig.ATTEMPT_TOKEN_SCHEME_NAME)
    @Operation(summary = "Resume an active or completed anonymous attempt")
    public ResumeAttemptResponse resumeAttempt(
            @PathVariable String attemptId,
            @RequestHeader(value = CbtAttemptEngineService.ATTEMPT_TOKEN_HEADER, required = false) String attemptToken
    ) {
        return attemptEngineService.resumeAttempt(attemptId, attemptToken);
    }

    @GetMapping("/attempts/{attemptId}/questions")
    @SecurityRequirement(name = OpenApiConfig.ATTEMPT_TOKEN_SCHEME_NAME)
    @Operation(summary = "Retrieve authorized key-stripped questions in the attempt's persisted order")
    public List<PublicQuestionPayloadResponse> getAttemptQuestions(
            @PathVariable String attemptId,
            @RequestHeader(value = CbtAttemptEngineService.ATTEMPT_TOKEN_HEADER, required = false) String attemptToken
    ) {
        return attemptEngineService.getAttemptQuestions(attemptId, attemptToken);
    }

    @PutMapping("/attempts/{attemptId}/responses/{questionId}")
    @SecurityRequirement(name = OpenApiConfig.ATTEMPT_TOKEN_SCHEME_NAME)
    @Operation(summary = "Save, update, clear, or mark-for-review an answer response")
    public AttemptResponseDto saveResponse(
            @PathVariable String attemptId,
            @PathVariable String questionId,
            @RequestHeader(value = CbtAttemptEngineService.ATTEMPT_TOKEN_HEADER, required = false) String attemptToken,
            @Valid @RequestBody SaveAttemptResponseRequest request
    ) {
        return attemptEngineService.saveResponse(attemptId, attemptToken, questionId, request);
    }

    @PostMapping("/attempts/{attemptId}/questions/{questionId}/visit")
    @SecurityRequirement(name = OpenApiConfig.ATTEMPT_TOKEN_SCHEME_NAME)
    @Operation(summary = "Transition a question navigation status from not_visited to not_answered")
    public AttemptResponseDto markQuestionVisited(
            @PathVariable String attemptId,
            @PathVariable String questionId,
            @RequestHeader(value = CbtAttemptEngineService.ATTEMPT_TOKEN_HEADER, required = false) String attemptToken
    ) {
        return attemptEngineService.markQuestionVisited(attemptId, attemptToken, questionId);
    }

    @PostMapping("/attempts/{attemptId}/submit")
    @SecurityRequirement(name = OpenApiConfig.ATTEMPT_TOKEN_SCHEME_NAME)
    @Operation(summary = "Submit an active attempt idempotently and compute authoritative server-side score")
    public TestResultResponse submitAttempt(
            @PathVariable String attemptId,
            @RequestHeader(value = CbtAttemptEngineService.ATTEMPT_TOKEN_HEADER, required = false) String attemptToken,
            @Valid @RequestBody(required = false) SubmitAttemptRequest request
    ) {
        return attemptEngineService.submitAttempt(attemptId, attemptToken, request);
    }

    @GetMapping("/attempts/{attemptId}/result")
    @SecurityRequirement(name = OpenApiConfig.ATTEMPT_TOKEN_SCHEME_NAME)
    @Operation(summary = "Retrieve authorized finalized score and post-submission answer review (when permitted)")
    public TestResultResponse getResult(
            @PathVariable String attemptId,
            @RequestHeader(value = CbtAttemptEngineService.ATTEMPT_TOKEN_HEADER, required = false) String attemptToken
    ) {
        return attemptEngineService.getResult(attemptId, attemptToken);
    }

    @PostMapping("/attempts/{attemptId}/issue-reports")
    @ResponseStatus(HttpStatus.CREATED)
    @SecurityRequirement(name = OpenApiConfig.ATTEMPT_TOKEN_SCHEME_NAME)
    @Operation(summary = "Submit a question issue report tied to an authorized anonymous attempt")
    public QuestionIssueReportResponse submitAttemptIssueReport(
            @PathVariable String attemptId,
            @RequestHeader(value = CbtAttemptEngineService.ATTEMPT_TOKEN_HEADER, required = false) String attemptToken,
            @Valid @RequestBody QuestionIssueReportRequest request
    ) {
        return dailyPracticeAndIssueService.submitIssueReport(request, attemptId, attemptToken);
    }

    @PostMapping("/issue-reports")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Submit a question issue report for a published mock test")
    public QuestionIssueReportResponse submitPublicIssueReport(
            @Valid @RequestBody QuestionIssueReportRequest request,
            @RequestHeader(value = CbtAttemptEngineService.ATTEMPT_TOKEN_HEADER, required = false) String attemptToken
    ) {
        return dailyPracticeAndIssueService.submitIssueReport(request, null, attemptToken);
    }

    @GetMapping("/daily-practice")
    @Operation(summary = "Retrieve standalone key-stripped daily practice questions excluded from all published mock tests")
    public List<PublicQuestionPayloadResponse> getDailyPracticeQuestions(
            @RequestParam(defaultValue = "3") int limit
    ) {
        return dailyPracticeAndIssueService.getDailyPracticeQuestions(limit);
    }

    @PostMapping("/daily-practice/{questionId}/check")
    @Operation(summary = "Check an answer for a standalone daily practice question (blocked for published test questions)")
    public DailyPracticeCheckResponse checkDailyPracticeAnswer(
            @PathVariable String questionId,
            @Valid @RequestBody DailyPracticeCheckRequest request
    ) {
        return dailyPracticeAndIssueService.checkDailyPracticeAnswer(questionId, request);
    }
}
