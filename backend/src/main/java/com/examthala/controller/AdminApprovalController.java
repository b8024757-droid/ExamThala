package com.examthala.controller;

import com.examthala.config.OpenApiConfig;
import com.examthala.dto.PagedResponse;
import com.examthala.dto.content.ApprovalQueueItemResponse;
import com.examthala.dto.content.EditorialReviewResponse;
import com.examthala.dto.content.EditorialStatusTransitionRequest;
import com.examthala.security.AuthenticatedUser;
import com.examthala.service.ApprovalAndDashboardService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/approvals")
@Tag(name = "Admin Approvals", description = "Unified editorial review queue, history, and validated status transitions.")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME_NAME)
@PreAuthorize("hasAuthority('approvals:manage')")
public class AdminApprovalController {

    private final ApprovalAndDashboardService approvalService;

    public AdminApprovalController(ApprovalAndDashboardService approvalService) {
        this.approvalService = approvalService;
    }

    @GetMapping("/queue")
    @Operation(summary = "List items in the editorial review and approval queue")
    public PagedResponse<ApprovalQueueItemResponse> listQueue(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String entityType,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return approvalService.listApprovalQueue(status, entityType, q, page, size);
    }

    @GetMapping("/history")
    @Operation(summary = "List paginated editorial review history across all modules")
    public PagedResponse<EditorialReviewResponse> listHistory(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return approvalService.listReviewHistory(page, size);
    }

    @GetMapping("/{entityType}/{id}/reviews")
    @Operation(summary = "List editorial review history for a specific content entity")
    public List<EditorialReviewResponse> listReviewsForEntity(
            @PathVariable String entityType,
            @PathVariable String id
    ) {
        return approvalService.listReviewsForEntity(entityType, id);
    }

    @PatchMapping("/{entityType}/{id}")
    @Operation(summary = "Transition an editorial entity status with validation, parent checks, and audit logging")
    public ApprovalQueueItemResponse transitionStatus(
            @PathVariable String entityType,
            @PathVariable String id,
            @Valid @RequestBody EditorialStatusTransitionRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return approvalService.transitionEntityStatus(entityType, id, request, actor);
    }
}
