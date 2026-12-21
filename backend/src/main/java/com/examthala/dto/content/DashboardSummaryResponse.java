package com.examthala.dto.content;

import java.util.List;

/**
 * Complete database-backed dashboard summary across all implemented ExamThala modules
 * (content, approvals, question bank, mock tests, attempts, PDF imports, issue reports,
 * contact enquiries, and unified recent audit activities). Zero fabricated numbers.
 */
public record DashboardSummaryResponse(
        long totalExaminations,
        long publishedExaminations,
        long totalNotifications,
        long publishedNotifications,
        long totalStudyResources,
        long publishedStudyResources,
        long totalPublishedContent,
        long pendingReviews,
        long changesRequestedCount,
        long draftCount,
        long totalMockTests,
        long publishedMockTests,
        long totalQuestions,
        long verifiedQuestions,
        long openIssueReports,
        long totalTestAttempts,
        long submittedTestAttempts,
        long inProgressTestAttempts,
        long totalPdfImportJobs,
        long activePdfImportJobs,
        long readyForVerificationPdfJobs,
        long failedPdfImportJobs,
        long completedPdfImportJobs,
        long newContactEnquiries,
        List<ModuleCountDto> moduleInventory,
        List<NotificationResponse> upcomingNotifications,
        List<ApprovalQueueItemResponse> approvalHighlights,
        List<AuditEntryResponse> recentActivities
) {
    public record ModuleCountDto(String module, long total, long published) {
    }
}
