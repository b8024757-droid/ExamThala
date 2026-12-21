package com.examthala.controller;

import com.examthala.config.OpenApiConfig;
import com.examthala.dto.PagedResponse;
import com.examthala.dto.cbt.BulkCategorizeQuestionsRequest;
import com.examthala.dto.cbt.QuestionRequest;
import com.examthala.dto.cbt.QuestionResponse;
import com.examthala.service.QuestionBankService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Administrative question bank controller protected by question_bank:verify permission.
 * PDF extraction itself is deferred to Phase 5.
 */
@RestController
@RequestMapping("/api/v1/admin/questions")
@Tag(name = "Admin Question Bank", description = "Bilingual question bank CRUD, verification, duplication, archival, and bulk categorization.")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME_NAME)
@PreAuthorize("hasAuthority('question_bank:verify')")
public class AdminQuestionBankController {

    private final QuestionBankService questionBankService;

    public AdminQuestionBankController(QuestionBankService questionBankService) {
        this.questionBankService = questionBankService;
    }

    @GetMapping
    @Operation(summary = "Search, filter, sort, and paginate question bank records")
    public PagedResponse<QuestionResponse> listQuestions(
            @RequestParam(required = false) String examinationId,
            @RequestParam(required = false) String subject,
            @RequestParam(required = false) String topic,
            @RequestParam(required = false) String difficulty,
            @RequestParam(required = false) String language,
            @RequestParam(required = false) String source,
            @RequestParam(required = false) String verificationStatus,
            @RequestParam(required = false) Boolean archived,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "updatedAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir
    ) {
        return questionBankService.listQuestions(
                examinationId,
                subject,
                topic,
                difficulty,
                language,
                source,
                verificationStatus,
                archived,
                q,
                page,
                size,
                sortBy,
                sortDir
        );
    }

    @GetMapping("/{id}")
    @Operation(summary = "Retrieve a single question with answer key and editorial metadata")
    public QuestionResponse getQuestion(@PathVariable String id) {
        return questionBankService.getQuestion(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a new bilingual question with 2-6 options and optional media attachment")
    public QuestionResponse createQuestion(@Valid @RequestBody QuestionRequest request) {
        return questionBankService.createQuestion(request);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update an existing question and its answer options")
    public QuestionResponse updateQuestion(
            @PathVariable String id,
            @Valid @RequestBody QuestionRequest request
    ) {
        return questionBankService.updateQuestion(id, request);
    }

    @PostMapping("/{id}/duplicate")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Duplicate a question into a new needs_review draft")
    public QuestionResponse duplicateQuestion(@PathVariable String id) {
        return questionBankService.duplicateQuestion(id);
    }

    @PatchMapping("/{id}/archive")
    @Operation(summary = "Archive or restore a question")
    public QuestionResponse archiveQuestion(
            @PathVariable String id,
            @RequestParam(defaultValue = "true") boolean archived
    ) {
        return questionBankService.setArchived(id, archived);
    }

    @PatchMapping("/{id}/verification")
    @Operation(summary = "Update question verification status and optional extraction warning")
    public QuestionResponse updateVerification(
            @PathVariable String id,
            @RequestParam String status,
            @RequestParam(required = false) String extractionWarning
    ) {
        return questionBankService.updateVerificationStatus(id, status, extractionWarning);
    }

    @PostMapping("/bulk-categorize")
    @Operation(summary = "Bulk update subject and topic across multiple questions")
    public Map<String, Integer> bulkCategorize(@Valid @RequestBody BulkCategorizeQuestionsRequest request) {
        int updatedCount = questionBankService.bulkCategorize(request);
        return Map.of("updatedCount", updatedCount);
    }
}
