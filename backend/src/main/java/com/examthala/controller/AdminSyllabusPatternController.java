package com.examthala.controller;

import com.examthala.config.OpenApiConfig;
import com.examthala.dto.PagedResponse;
import com.examthala.dto.content.EditorialStatusTransitionRequest;
import com.examthala.dto.content.ExamPatternRequest;
import com.examthala.dto.content.ExamPatternResponse;
import com.examthala.dto.content.SyllabusRequest;
import com.examthala.dto.content.SyllabusResponse;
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
@RequestMapping("/api/v1/admin")
@Tag(name = "Admin Syllabi & Exam Patterns", description = "Syllabus units/topics and examination pattern papers management.")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME_NAME)
public class AdminSyllabusPatternController {

    private final NotificationAndLearningService service;

    public AdminSyllabusPatternController(NotificationAndLearningService service) {
        this.service = service;
    }

    // ---------- Syllabi ----------

    @GetMapping("/syllabi")
    @PreAuthorize("hasAnyAuthority('study_resources:write', 'approvals:manage')")
    @Operation(summary = "List and filter syllabi")
    public PagedResponse<SyllabusResponse> listSyllabi(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String examinationId,
            @RequestParam(required = false) String editorialStatus,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir
    ) {
        return service.listSyllabi(q, examinationId, editorialStatus, page, size, sortBy, sortDir);
    }

    @GetMapping("/syllabi/{id}")
    @PreAuthorize("hasAnyAuthority('study_resources:write', 'approvals:manage')")
    @Operation(summary = "Get syllabus by ID")
    public SyllabusResponse getSyllabus(@PathVariable String id) {
        return service.getSyllabus(id);
    }

    @PostMapping("/syllabi")
    @PreAuthorize("hasAuthority('study_resources:write')")
    @Operation(summary = "Create a syllabus with ordered units and topics")
    public ResponseEntity<SyllabusResponse> createSyllabus(
            @Valid @RequestBody SyllabusRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.createSyllabus(request, actor));
    }

    @PutMapping("/syllabi/{id}")
    @PreAuthorize("hasAuthority('study_resources:write')")
    @Operation(summary = "Update a syllabus and replace ordered units/topics")
    public SyllabusResponse updateSyllabus(
            @PathVariable String id,
            @Valid @RequestBody SyllabusRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return service.updateSyllabus(id, request, actor);
    }

    @PatchMapping("/syllabi/{id}/editorial-status")
    @PreAuthorize("hasAnyAuthority('study_resources:write', 'approvals:manage')")
    @Operation(summary = "Transition a syllabus editorial status")
    public SyllabusResponse transitionSyllabusStatus(
            @PathVariable String id,
            @Valid @RequestBody EditorialStatusTransitionRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return service.transitionSyllabusStatus(id, request, actor);
    }

    @DeleteMapping("/syllabi/{id}")
    @PreAuthorize("hasAnyAuthority('study_resources:write', 'approvals:manage')")
    @Operation(summary = "Safely archive a syllabus")
    public SyllabusResponse archiveSyllabus(
            @PathVariable String id,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return service.archiveSyllabus(id, actor);
    }

    // ---------- Exam Patterns ----------

    @GetMapping("/exam-patterns")
    @PreAuthorize("hasAnyAuthority('study_resources:write', 'approvals:manage')")
    @Operation(summary = "List and filter exam patterns")
    public PagedResponse<ExamPatternResponse> listExamPatterns(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String examinationId,
            @RequestParam(required = false) String editorialStatus,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir
    ) {
        return service.listExamPatterns(q, examinationId, editorialStatus, page, size, sortBy, sortDir);
    }

    @GetMapping("/exam-patterns/{id}")
    @PreAuthorize("hasAnyAuthority('study_resources:write', 'approvals:manage')")
    @Operation(summary = "Get exam pattern by ID")
    public ExamPatternResponse getExamPattern(@PathVariable String id) {
        return service.getExamPattern(id);
    }

    @PostMapping("/exam-patterns")
    @PreAuthorize("hasAuthority('study_resources:write')")
    @Operation(summary = "Create an exam pattern with papers")
    public ResponseEntity<ExamPatternResponse> createExamPattern(
            @Valid @RequestBody ExamPatternRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.createExamPattern(request, actor));
    }

    @PutMapping("/exam-patterns/{id}")
    @PreAuthorize("hasAuthority('study_resources:write')")
    @Operation(summary = "Update an exam pattern and replace papers")
    public ExamPatternResponse updateExamPattern(
            @PathVariable String id,
            @Valid @RequestBody ExamPatternRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return service.updateExamPattern(id, request, actor);
    }

    @PatchMapping("/exam-patterns/{id}/editorial-status")
    @PreAuthorize("hasAnyAuthority('study_resources:write', 'approvals:manage')")
    @Operation(summary = "Transition an exam pattern editorial status")
    public ExamPatternResponse transitionExamPatternStatus(
            @PathVariable String id,
            @Valid @RequestBody EditorialStatusTransitionRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return service.transitionExamPatternStatus(id, request, actor);
    }

    @DeleteMapping("/exam-patterns/{id}")
    @PreAuthorize("hasAnyAuthority('study_resources:write', 'approvals:manage')")
    @Operation(summary = "Safely archive an exam pattern")
    public ExamPatternResponse archiveExamPattern(
            @PathVariable String id,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return service.archiveExamPattern(id, actor);
    }
}
