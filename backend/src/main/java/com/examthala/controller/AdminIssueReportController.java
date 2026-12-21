package com.examthala.controller;

import com.examthala.config.OpenApiConfig;
import com.examthala.dto.PagedResponse;
import com.examthala.dto.cbt.QuestionIssueReportResponse;
import com.examthala.dto.cbt.UpdateIssueReportRequest;
import com.examthala.service.DailyPracticeAndIssueService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Administrative triage controller for learner-submitted question issue reports.
 */
@RestController
@RequestMapping("/api/v1/admin/issue-reports")
@Tag(name = "Admin Issue Reports", description = "Review and resolve learner-submitted question issue reports.")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME_NAME)
@PreAuthorize("hasAuthority('issue_reports:resolve')")
public class AdminIssueReportController {

    private final DailyPracticeAndIssueService dailyPracticeAndIssueService;

    public AdminIssueReportController(DailyPracticeAndIssueService dailyPracticeAndIssueService) {
        this.dailyPracticeAndIssueService = dailyPracticeAndIssueService;
    }

    @GetMapping
    @Operation(summary = "List and filter learner question issue reports")
    public PagedResponse<QuestionIssueReportResponse> listIssueReports(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String mockTestId,
            @RequestParam(required = false) String questionId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "reportedAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir
    ) {
        return dailyPracticeAndIssueService.listIssueReports(
                status, mockTestId, questionId, page, size, sortBy, sortDir);
    }

    @PatchMapping("/{id}")
    @Operation(summary = "Update status and resolution note of a learner issue report")
    public QuestionIssueReportResponse updateIssueReport(
            @PathVariable String id,
            @Valid @RequestBody UpdateIssueReportRequest request
    ) {
        return dailyPracticeAndIssueService.updateIssueReportStatus(id, request);
    }
}
