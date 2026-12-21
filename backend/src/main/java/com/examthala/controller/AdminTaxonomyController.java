package com.examthala.controller;

import com.examthala.config.OpenApiConfig;
import com.examthala.dto.PagedResponse;
import com.examthala.dto.content.CategoryRequest;
import com.examthala.dto.content.CategoryResponse;
import com.examthala.dto.content.EditorialStatusTransitionRequest;
import com.examthala.dto.content.RecruitingBodyRequest;
import com.examthala.dto.content.RecruitingBodyResponse;
import com.examthala.security.AuthenticatedUser;
import com.examthala.service.TaxonomyAndExamService;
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
@RequestMapping("/api/v1/admin")
@Tag(name = "Admin Taxonomy", description = "Examination categories and recruiting bodies management.")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME_NAME)
public class AdminTaxonomyController {

    private final TaxonomyAndExamService taxonomyAndExamService;

    public AdminTaxonomyController(TaxonomyAndExamService taxonomyAndExamService) {
        this.taxonomyAndExamService = taxonomyAndExamService;
    }

    // ---------- Categories ----------

    @GetMapping("/categories")
    @PreAuthorize("hasAnyAuthority('exams:write', 'approvals:manage')")
    @Operation(summary = "List and filter examination categories")
    public PagedResponse<CategoryResponse> listCategories(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String editorialStatus,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir
    ) {
        return taxonomyAndExamService.listCategories(q, editorialStatus, page, size, sortBy, sortDir);
    }

    @GetMapping("/categories/{id}")
    @PreAuthorize("hasAnyAuthority('exams:write', 'approvals:manage')")
    @Operation(summary = "Get category by ID")
    public CategoryResponse getCategory(@PathVariable String id) {
        return taxonomyAndExamService.getCategory(id);
    }

    @PostMapping("/categories")
    @PreAuthorize("hasAuthority('exams:write')")
    @Operation(summary = "Create an examination category")
    public ResponseEntity<CategoryResponse> createCategory(
            @Valid @RequestBody CategoryRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(taxonomyAndExamService.createCategory(request, actor));
    }

    @PutMapping("/categories/{id}")
    @PreAuthorize("hasAuthority('exams:write')")
    @Operation(summary = "Update an examination category")
    public CategoryResponse updateCategory(
            @PathVariable String id,
            @Valid @RequestBody CategoryRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return taxonomyAndExamService.updateCategory(id, request, actor);
    }

    @PatchMapping("/categories/{id}/editorial-status")
    @PreAuthorize("hasAnyAuthority('exams:write', 'approvals:manage')")
    @Operation(summary = "Transition a category editorial status")
    public CategoryResponse transitionCategoryStatus(
            @PathVariable String id,
            @Valid @RequestBody EditorialStatusTransitionRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return taxonomyAndExamService.transitionCategoryStatus(id, request, actor);
    }

    @DeleteMapping("/categories/{id}")
    @PreAuthorize("hasAuthority('exams:write')")
    @Operation(summary = "Delete an unreferenced category (409 if referenced by child records)")
    public ResponseEntity<Void> deleteCategory(
            @PathVariable String id,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        taxonomyAndExamService.deleteCategory(id, actor);
        return ResponseEntity.noContent().build();
    }

    // ---------- Recruiting Bodies ----------

    @GetMapping("/recruiting-bodies")
    @PreAuthorize("hasAnyAuthority('exams:write', 'approvals:manage')")
    @Operation(summary = "List and filter recruiting bodies")
    public PagedResponse<RecruitingBodyResponse> listRecruitingBodies(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String jurisdiction,
            @RequestParam(required = false) String editorialStatus,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir
    ) {
        return taxonomyAndExamService.listRecruitingBodies(q, jurisdiction, editorialStatus, page, size, sortBy, sortDir);
    }

    @GetMapping("/recruiting-bodies/{id}")
    @PreAuthorize("hasAnyAuthority('exams:write', 'approvals:manage')")
    @Operation(summary = "Get recruiting body by ID")
    public RecruitingBodyResponse getRecruitingBody(@PathVariable String id) {
        return taxonomyAndExamService.getRecruitingBody(id);
    }

    @PostMapping("/recruiting-bodies")
    @PreAuthorize("hasAuthority('exams:write')")
    @Operation(summary = "Create a recruiting body")
    public ResponseEntity<RecruitingBodyResponse> createRecruitingBody(
            @Valid @RequestBody RecruitingBodyRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(taxonomyAndExamService.createRecruitingBody(request, actor));
    }

    @PutMapping("/recruiting-bodies/{id}")
    @PreAuthorize("hasAuthority('exams:write')")
    @Operation(summary = "Update a recruiting body")
    public RecruitingBodyResponse updateRecruitingBody(
            @PathVariable String id,
            @Valid @RequestBody RecruitingBodyRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return taxonomyAndExamService.updateRecruitingBody(id, request, actor);
    }

    @PatchMapping("/recruiting-bodies/{id}/editorial-status")
    @PreAuthorize("hasAnyAuthority('exams:write', 'approvals:manage')")
    @Operation(summary = "Transition a recruiting body editorial status")
    public RecruitingBodyResponse transitionRecruitingBodyStatus(
            @PathVariable String id,
            @Valid @RequestBody EditorialStatusTransitionRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return taxonomyAndExamService.transitionRecruitingBodyStatus(id, request, actor);
    }

    @DeleteMapping("/recruiting-bodies/{id}")
    @PreAuthorize("hasAuthority('exams:write')")
    @Operation(summary = "Delete an unreferenced recruiting body (409 if referenced by child records)")
    public ResponseEntity<Void> deleteRecruitingBody(
            @PathVariable String id,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        taxonomyAndExamService.deleteRecruitingBody(id, actor);
        return ResponseEntity.noContent().build();
    }
}
