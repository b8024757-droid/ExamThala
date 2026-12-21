package com.examthala.controller;

import com.examthala.config.OpenApiConfig;
import com.examthala.dto.PagedResponse;
import com.examthala.dto.content.CutoffRecordRequest;
import com.examthala.dto.content.CutoffRecordResponse;
import com.examthala.dto.content.EditorialStatusTransitionRequest;
import com.examthala.dto.content.PreparationRoadmapRequest;
import com.examthala.dto.content.PreparationRoadmapResponse;
import com.examthala.dto.content.PreparationStrategyRequest;
import com.examthala.dto.content.PreparationStrategyResponse;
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
@RequestMapping("/api/v1/admin")
@Tag(name = "Admin Guidance & Cutoffs", description = "Preparation roadmaps, strategies, and cutoff records management.")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME_NAME)
public class AdminGuidanceController {

    private final GuidanceAndAffairsService service;

    public AdminGuidanceController(GuidanceAndAffairsService service) {
        this.service = service;
    }

    // ---------- Preparation Roadmaps ----------

    @GetMapping("/roadmaps")
    @PreAuthorize("hasAnyAuthority('study_resources:write', 'approvals:manage')")
    @Operation(summary = "List and filter preparation roadmaps")
    public PagedResponse<PreparationRoadmapResponse> listRoadmaps(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String examinationId,
            @RequestParam(required = false) String editorialStatus,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir
    ) {
        return service.listRoadmaps(q, examinationId, editorialStatus, page, size, sortBy, sortDir);
    }

    @GetMapping("/roadmaps/{id}")
    @PreAuthorize("hasAnyAuthority('study_resources:write', 'approvals:manage')")
    @Operation(summary = "Get preparation roadmap by ID")
    public PreparationRoadmapResponse getRoadmap(@PathVariable String id) {
        return service.getRoadmap(id);
    }

    @PostMapping("/roadmaps")
    @PreAuthorize("hasAuthority('study_resources:write')")
    @Operation(summary = "Create a preparation roadmap")
    public ResponseEntity<PreparationRoadmapResponse> createRoadmap(
            @Valid @RequestBody PreparationRoadmapRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.createRoadmap(request, actor));
    }

    @PutMapping("/roadmaps/{id}")
    @PreAuthorize("hasAuthority('study_resources:write')")
    @Operation(summary = "Update a preparation roadmap")
    public PreparationRoadmapResponse updateRoadmap(
            @PathVariable String id,
            @Valid @RequestBody PreparationRoadmapRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return service.updateRoadmap(id, request, actor);
    }

    @PatchMapping("/roadmaps/{id}/editorial-status")
    @PreAuthorize("hasAnyAuthority('study_resources:write', 'approvals:manage')")
    @Operation(summary = "Transition a roadmap editorial status")
    public PreparationRoadmapResponse transitionRoadmapStatus(
            @PathVariable String id,
            @Valid @RequestBody EditorialStatusTransitionRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return service.transitionRoadmapStatus(id, request, actor);
    }

    @DeleteMapping("/roadmaps/{id}")
    @PreAuthorize("hasAnyAuthority('study_resources:write', 'approvals:manage')")
    @Operation(summary = "Safely archive a preparation roadmap")
    public PreparationRoadmapResponse archiveRoadmap(
            @PathVariable String id,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return service.archiveRoadmap(id, actor);
    }

    // ---------- Preparation Strategies ----------

    @GetMapping("/strategies")
    @PreAuthorize("hasAnyAuthority('study_resources:write', 'approvals:manage')")
    @Operation(summary = "List and filter preparation strategies")
    public PagedResponse<PreparationStrategyResponse> listStrategies(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String examinationId,
            @RequestParam(required = false) String editorialStatus,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir
    ) {
        return service.listStrategies(q, examinationId, editorialStatus, page, size, sortBy, sortDir);
    }

    @GetMapping("/strategies/{id}")
    @PreAuthorize("hasAnyAuthority('study_resources:write', 'approvals:manage')")
    @Operation(summary = "Get preparation strategy by ID")
    public PreparationStrategyResponse getStrategy(@PathVariable String id) {
        return service.getStrategy(id);
    }

    @PostMapping("/strategies")
    @PreAuthorize("hasAuthority('study_resources:write')")
    @Operation(summary = "Create a preparation strategy")
    public ResponseEntity<PreparationStrategyResponse> createStrategy(
            @Valid @RequestBody PreparationStrategyRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.createStrategy(request, actor));
    }

    @PutMapping("/strategies/{id}")
    @PreAuthorize("hasAuthority('study_resources:write')")
    @Operation(summary = "Update a preparation strategy")
    public PreparationStrategyResponse updateStrategy(
            @PathVariable String id,
            @Valid @RequestBody PreparationStrategyRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return service.updateStrategy(id, request, actor);
    }

    @PatchMapping("/strategies/{id}/editorial-status")
    @PreAuthorize("hasAnyAuthority('study_resources:write', 'approvals:manage')")
    @Operation(summary = "Transition a strategy editorial status")
    public PreparationStrategyResponse transitionStrategyStatus(
            @PathVariable String id,
            @Valid @RequestBody EditorialStatusTransitionRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return service.transitionStrategyStatus(id, request, actor);
    }

    @DeleteMapping("/strategies/{id}")
    @PreAuthorize("hasAnyAuthority('study_resources:write', 'approvals:manage')")
    @Operation(summary = "Safely archive a preparation strategy")
    public PreparationStrategyResponse archiveStrategy(
            @PathVariable String id,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return service.archiveStrategy(id, actor);
    }

    // ---------- Cutoff Records ----------

    @GetMapping("/cutoffs")
    @PreAuthorize("hasAnyAuthority('study_resources:write', 'approvals:manage')")
    @Operation(summary = "List and filter cutoff records")
    public PagedResponse<CutoffRecordResponse> listCutoffs(
            @RequestParam(required = false) String examinationId,
            @RequestParam(required = false) String cycleYear,
            @RequestParam(required = false) String editorialStatus,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir
    ) {
        return service.listCutoffs(examinationId, cycleYear, editorialStatus, page, size, sortBy, sortDir);
    }

    @GetMapping("/cutoffs/{id}")
    @PreAuthorize("hasAnyAuthority('study_resources:write', 'approvals:manage')")
    @Operation(summary = "Get cutoff record by ID")
    public CutoffRecordResponse getCutoff(@PathVariable String id) {
        return service.getCutoff(id);
    }

    @PostMapping("/cutoffs")
    @PreAuthorize("hasAuthority('study_resources:write')")
    @Operation(summary = "Create a cutoff record")
    public ResponseEntity<CutoffRecordResponse> createCutoff(
            @Valid @RequestBody CutoffRecordRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.createCutoff(request, actor));
    }

    @PutMapping("/cutoffs/{id}")
    @PreAuthorize("hasAuthority('study_resources:write')")
    @Operation(summary = "Update a cutoff record")
    public CutoffRecordResponse updateCutoff(
            @PathVariable String id,
            @Valid @RequestBody CutoffRecordRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return service.updateCutoff(id, request, actor);
    }

    @PatchMapping("/cutoffs/{id}/editorial-status")
    @PreAuthorize("hasAnyAuthority('study_resources:write', 'approvals:manage')")
    @Operation(summary = "Transition a cutoff record editorial status")
    public CutoffRecordResponse transitionCutoffStatus(
            @PathVariable String id,
            @Valid @RequestBody EditorialStatusTransitionRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return service.transitionCutoffStatus(id, request, actor);
    }

    @DeleteMapping("/cutoffs/{id}")
    @PreAuthorize("hasAnyAuthority('study_resources:write', 'approvals:manage')")
    @Operation(summary = "Delete a cutoff record (published records require approvals:manage)")
    public ResponseEntity<Void> deleteCutoff(
            @PathVariable String id,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        service.deleteCutoff(id, actor);
        return ResponseEntity.noContent().build();
    }
}
