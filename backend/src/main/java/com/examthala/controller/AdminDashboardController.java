package com.examthala.controller;

import com.examthala.config.OpenApiConfig;
import com.examthala.dto.content.DashboardSummaryResponse;
import com.examthala.security.AuthenticatedUser;
import com.examthala.service.ApprovalAndDashboardService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/dashboard")
@Tag(name = "Admin Dashboard", description = "Database-backed operational summary across all implemented ExamThala modules.")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME_NAME)
public class AdminDashboardController {

    private final ApprovalAndDashboardService approvalAndDashboardService;

    public AdminDashboardController(ApprovalAndDashboardService approvalAndDashboardService) {
        this.approvalAndDashboardService = approvalAndDashboardService;
    }

    @GetMapping("/summary")
    @PreAuthorize("hasAnyAuthority('exams:write', 'notifications:draft', 'notifications:publish', 'study_resources:write', 'current_affairs:write', 'question_bank:verify', 'mock_tests:review', 'mock_tests:publish', 'settings:write', 'approvals:manage', 'audit_logs:read')")
    @Operation(summary = "Get real DB-backed module counts, pending reviews, and authorized highlights")
    public DashboardSummaryResponse getSummary(@AuthenticationPrincipal AuthenticatedUser actor) {
        DashboardSummaryResponse summary = approvalAndDashboardService.getDashboardSummary();
        boolean canViewApprovals = actor != null && actor.hasPermission("approvals:manage");
        boolean canViewAuditLogs = actor != null && actor.hasPermission("audit_logs:read");
        boolean canViewEnquiries = actor != null && actor.hasPermission("settings:write");
        if (canViewApprovals && canViewAuditLogs && canViewEnquiries) {
            return summary;
        }
        return new DashboardSummaryResponse(
                summary.totalExaminations(),
                summary.publishedExaminations(),
                summary.totalNotifications(),
                summary.publishedNotifications(),
                summary.totalStudyResources(),
                summary.publishedStudyResources(),
                summary.totalPublishedContent(),
                summary.pendingReviews(),
                summary.changesRequestedCount(),
                summary.draftCount(),
                summary.totalMockTests(),
                summary.publishedMockTests(),
                summary.totalQuestions(),
                summary.verifiedQuestions(),
                summary.openIssueReports(),
                summary.totalTestAttempts(),
                summary.submittedTestAttempts(),
                summary.inProgressTestAttempts(),
                summary.totalPdfImportJobs(),
                summary.activePdfImportJobs(),
                summary.readyForVerificationPdfJobs(),
                summary.failedPdfImportJobs(),
                summary.completedPdfImportJobs(),
                canViewEnquiries ? summary.newContactEnquiries() : 0L,
                summary.moduleInventory(),
                summary.upcomingNotifications(),
                canViewApprovals ? summary.approvalHighlights() : List.of(),
                canViewAuditLogs ? summary.recentActivities() : List.of()
        );
    }
}
