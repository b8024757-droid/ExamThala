package com.examthala.controller;

import com.examthala.config.OpenApiConfig;
import com.examthala.dto.PagedResponse;
import com.examthala.dto.content.EditorialStatusTransitionRequest;
import com.examthala.dto.content.ExaminationRequest;
import com.examthala.dto.content.ExaminationResponse;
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
@RequestMapping("/api/v1/admin/examinations")
@Tag(name = "Admin Examinations", description = "Examination CRUD, duplication, archival, and editorial workflow.")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME_NAME)
public class AdminExamController {

    private final TaxonomyAndExamService taxonomyAndExamService;

    public AdminExamController(TaxonomyAndExamService taxonomyAndExamService) {
        this.taxonomyAndExamService = taxonomyAndExamService;
    }

    @GetMapping
    @PreAuthorize("hasAnyAuthority('exams:write', 'approvals:manage')")
    @Operation(summary = "List and filter examinations")
    public PagedResponse<ExaminationResponse> listExaminations(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String categoryId,
            @RequestParam(required = false) String recruitingBodyId,
            @RequestParam(required = false) String level,
            @RequestParam(required = false) String editorialStatus,
            @RequestParam(required = false) String recruitmentStatus,
            @RequestParam(required = false) Boolean featured,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir
    ) {
        return taxonomyAndExamService.listExaminations(
                q, categoryId, recruitingBodyId, level, editorialStatus, recruitmentStatus, featured,
                page, size, sortBy, sortDir
        );
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyAuthority('exams:write', 'approvals:manage')")
    @Operation(summary = "Get examination by ID")
    public ExaminationResponse getExamination(@PathVariable String id) {
        return taxonomyAndExamService.getExamination(id);
    }

    @PostMapping
    @PreAuthorize("hasAuthority('exams:write')")
    @Operation(summary = "Create an examination")
    public ResponseEntity<ExaminationResponse> createExamination(
            @Valid @RequestBody ExaminationRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(taxonomyAndExamService.createExamination(request, actor));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('exams:write')")
    @Operation(summary = "Update an examination")
    public ExaminationResponse updateExamination(
            @PathVariable String id,
            @Valid @RequestBody ExaminationRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return taxonomyAndExamService.updateExamination(id, request, actor);
    }

    @PostMapping("/{id}/duplicate")
    @PreAuthorize("hasAuthority('exams:write')")
    @Operation(summary = "Duplicate an examination into a new draft copy with a unique slug")
    public ResponseEntity<ExaminationResponse> duplicateExamination(
            @PathVariable String id,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(taxonomyAndExamService.duplicateExamination(id, actor));
    }

    @PatchMapping("/{id}/editorial-status")
    @PreAuthorize("hasAnyAuthority('exams:write', 'approvals:manage')")
    @Operation(summary = "Transition an examination editorial status")
    public ExaminationResponse transitionStatus(
            @PathVariable String id,
            @Valid @RequestBody EditorialStatusTransitionRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return taxonomyAndExamService.transitionExaminationStatus(id, request, actor);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyAuthority('exams:write', 'approvals:manage')")
    @Operation(summary = "Safely archive an examination")
    public ExaminationResponse archiveExamination(
            @PathVariable String id,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return taxonomyAndExamService.archiveExamination(id, actor);
    }
}
