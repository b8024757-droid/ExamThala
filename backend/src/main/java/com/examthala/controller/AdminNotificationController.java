package com.examthala.controller;

import com.examthala.config.OpenApiConfig;
import com.examthala.dto.PagedResponse;
import com.examthala.dto.content.EditorialStatusTransitionRequest;
import com.examthala.dto.content.NotificationRequest;
import com.examthala.dto.content.NotificationResponse;
import com.examthala.security.AuthenticatedUser;
import com.examthala.service.NotificationAndLearningService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/notifications")
@Tag(name = "Admin Notifications", description = "Recruitment notification drafting, editing, publication, and archival.")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME_NAME)
public class AdminNotificationController {

    private final NotificationAndLearningService service;

    public AdminNotificationController(NotificationAndLearningService service) {
        this.service = service;
    }

    @GetMapping
    @PreAuthorize("hasAnyAuthority('notifications:draft', 'notifications:publish', 'approvals:manage')")
    @Operation(summary = "List and filter notifications")
    public PagedResponse<NotificationResponse> listNotifications(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String examinationId,
            @RequestParam(required = false) String categoryId,
            @RequestParam(required = false) String recruitmentStatus,
            @RequestParam(required = false) String editorialStatus,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir
    ) {
        return service.listNotifications(
                q, examinationId, categoryId, recruitmentStatus, editorialStatus, page, size, sortBy, sortDir
        );
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyAuthority('notifications:draft', 'notifications:publish', 'approvals:manage')")
    @Operation(summary = "Get notification by ID")
    public NotificationResponse getNotification(@PathVariable String id) {
        return service.getNotification(id);
    }

    @PostMapping
    @PreAuthorize("hasAnyAuthority('notifications:draft', 'notifications:publish')")
    @Operation(summary = "Create a recruitment notification")
    public ResponseEntity<NotificationResponse> createNotification(
            @Valid @RequestBody NotificationRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.createNotification(request, actor));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyAuthority('notifications:draft', 'notifications:publish')")
    @Operation(summary = "Update a recruitment notification")
    public NotificationResponse updateNotification(
            @PathVariable String id,
            @Valid @RequestBody NotificationRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return service.updateNotification(id, request, actor);
    }

    @PatchMapping("/{id}/editorial-status")
    @PreAuthorize("hasAnyAuthority('notifications:draft', 'notifications:publish', 'approvals:manage')")
    @Operation(summary = "Transition a notification editorial status")
    public NotificationResponse transitionStatus(
            @PathVariable String id,
            @Valid @RequestBody EditorialStatusTransitionRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return service.transitionNotificationStatus(id, request, actor);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyAuthority('notifications:draft', 'notifications:publish', 'approvals:manage')")
    @Operation(summary = "Safely archive a notification")
    public NotificationResponse archiveNotification(
            @PathVariable String id,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return service.archiveNotification(id, actor);
    }
}
