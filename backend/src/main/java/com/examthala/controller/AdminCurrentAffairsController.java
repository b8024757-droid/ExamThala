package com.examthala.controller;

import com.examthala.config.OpenApiConfig;
import com.examthala.dto.PagedResponse;
import com.examthala.dto.content.CurrentAffairsArticleRequest;
import com.examthala.dto.content.CurrentAffairsArticleResponse;
import com.examthala.dto.content.EditorialStatusTransitionRequest;
import com.examthala.security.AuthenticatedUser;
import com.examthala.service.GuidanceAndAffairsService;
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
@RequestMapping("/api/v1/admin/current-affairs")
@Tag(name = "Admin Current Affairs", description = "Bilingual current affairs articles authoring, review, and archival.")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME_NAME)
public class AdminCurrentAffairsController {

    private final GuidanceAndAffairsService service;

    public AdminCurrentAffairsController(GuidanceAndAffairsService service) {
        this.service = service;
    }

    @GetMapping
    @PreAuthorize("hasAnyAuthority('current_affairs:write', 'approvals:manage')")
    @Operation(summary = "List and filter current affairs articles")
    public PagedResponse<CurrentAffairsArticleResponse> listCurrentAffairs(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String topic,
            @RequestParam(required = false) String editorialStatus,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir
    ) {
        return service.listCurrentAffairs(q, topic, editorialStatus, page, size, sortBy, sortDir);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyAuthority('current_affairs:write', 'approvals:manage')")
    @Operation(summary = "Get current affairs article by ID")
    public CurrentAffairsArticleResponse getCurrentAffairs(@PathVariable String id) {
        return service.getCurrentAffairs(id);
    }

    @PostMapping
    @PreAuthorize("hasAuthority('current_affairs:write')")
    @Operation(summary = "Create a current affairs article")
    public ResponseEntity<CurrentAffairsArticleResponse> createCurrentAffairs(
            @Valid @RequestBody CurrentAffairsArticleRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.createCurrentAffairs(request, actor));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('current_affairs:write')")
    @Operation(summary = "Update a current affairs article")
    public CurrentAffairsArticleResponse updateCurrentAffairs(
            @PathVariable String id,
            @Valid @RequestBody CurrentAffairsArticleRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return service.updateCurrentAffairs(id, request, actor);
    }

    @PatchMapping("/{id}/editorial-status")
    @PreAuthorize("hasAnyAuthority('current_affairs:write', 'approvals:manage')")
    @Operation(summary = "Transition a current affairs article editorial status")
    public CurrentAffairsArticleResponse transitionStatus(
            @PathVariable String id,
            @Valid @RequestBody EditorialStatusTransitionRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return service.transitionCurrentAffairsStatus(id, request, actor);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyAuthority('current_affairs:write', 'approvals:manage')")
    @Operation(summary = "Safely archive a current affairs article")
    public CurrentAffairsArticleResponse archiveCurrentAffairs(
            @PathVariable String id,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return service.archiveCurrentAffairs(id, actor);
    }
}
