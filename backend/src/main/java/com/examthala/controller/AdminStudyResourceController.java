package com.examthala.controller;

import com.examthala.config.OpenApiConfig;
import com.examthala.dto.PagedResponse;
import com.examthala.dto.content.EditorialStatusTransitionRequest;
import com.examthala.dto.content.StudyResourceRequest;
import com.examthala.dto.content.StudyResourceResponse;
import com.examthala.dto.platform.StudyResourceFileResponse;
import com.examthala.security.AuthenticatedUser;
import com.examthala.service.NotificationAndLearningService;
import com.examthala.service.StudyResourceFileService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.Locale;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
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
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/admin/study-resources")
@Tag(name = "Admin Study Resources", description = "Study notes, PYQs, guides, and booklist management.")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME_NAME)
public class AdminStudyResourceController {

    private final NotificationAndLearningService service;
    private final StudyResourceFileService fileService;

    public AdminStudyResourceController(
            NotificationAndLearningService service,
            StudyResourceFileService fileService
    ) {
        this.service = service;
        this.fileService = fileService;
    }

    @GetMapping
    @PreAuthorize("hasAnyAuthority('study_resources:write', 'approvals:manage')")
    @Operation(summary = "List and filter study resources")
    public PagedResponse<StudyResourceResponse> listStudyResources(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String examinationId,
            @RequestParam(required = false) String categoryId,
            @RequestParam(required = false) String resourceType,
            @RequestParam(required = false) String editorialStatus,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir
    ) {
        return service.listStudyResources(
                q, examinationId, categoryId, resourceType, editorialStatus, page, size, sortBy, sortDir
        );
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyAuthority('study_resources:write', 'approvals:manage')")
    @Operation(summary = "Get study resource by ID")
    public StudyResourceResponse getStudyResource(@PathVariable String id) {
        return service.getStudyResource(id);
    }

    @PostMapping
    @PreAuthorize("hasAuthority('study_resources:write')")
    @Operation(summary = "Create a study resource")
    public ResponseEntity<StudyResourceResponse> createStudyResource(
            @Valid @RequestBody StudyResourceRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.createStudyResource(request, actor));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('study_resources:write')")
    @Operation(summary = "Update a study resource")
    public StudyResourceResponse updateStudyResource(
            @PathVariable String id,
            @Valid @RequestBody StudyResourceRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return service.updateStudyResource(id, request, actor);
    }

    @PatchMapping("/{id}/editorial-status")
    @PreAuthorize("hasAnyAuthority('study_resources:write', 'approvals:manage')")
    @Operation(summary = "Transition a study resource editorial status")
    public StudyResourceResponse transitionStatus(
            @PathVariable String id,
            @Valid @RequestBody EditorialStatusTransitionRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return service.transitionStudyResourceStatus(id, request, actor);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyAuthority('study_resources:write', 'approvals:manage')")
    @Operation(summary = "Safely archive a study resource")
    public StudyResourceResponse archiveStudyResource(
            @PathVariable String id,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return service.archiveStudyResource(id, actor);
    }

    @PostMapping(value = "/{id}/file", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAuthority('study_resources:write')")
    @Operation(summary = "Upload or replace a verified study resource PDF in isolated storage")
    public ResponseEntity<StudyResourceFileResponse> uploadFile(
            @PathVariable String id,
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(fileService.uploadFile(id, file, actor));
    }

    @GetMapping("/{id}/file/metadata")
    @PreAuthorize("hasAnyAuthority('study_resources:write', 'approvals:manage')")
    @Operation(summary = "Get attached study resource file metadata")
    public StudyResourceFileResponse getFileMetadata(@PathVariable String id) {
        return fileService.getAdminFileMetadata(id);
    }

    @GetMapping("/{id}/file")
    @PreAuthorize("hasAnyAuthority('study_resources:write', 'approvals:manage')")
    @Operation(summary = "Download an attached study resource file (authorized staff access for drafts/published)")
    public ResponseEntity<InputStreamResource> downloadFile(@PathVariable String id) {
        StudyResourceFileService.FileDownloadPayload payload = fileService.openAdminDownload(id);
        String safeName = sanitizeAttachmentName(payload.fileName());
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .contentLength(payload.contentLength())
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + safeName + "\"")
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(new InputStreamResource(payload.stream()));
    }

    @DeleteMapping("/{id}/file")
    @PreAuthorize("hasAuthority('study_resources:write')")
    @Operation(summary = "Delete the attached file for a study resource")
    public ResponseEntity<Void> deleteFile(
            @PathVariable String id,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        fileService.deleteFile(id, actor);
        return ResponseEntity.noContent().build();
    }

    private String sanitizeAttachmentName(String raw) {
        if (raw == null || raw.isBlank()) {
            return "study-resource.pdf";
        }
        String cleaned = raw.replaceAll("[^A-Za-z0-9._-]", "_");
        if (cleaned.isBlank() || ".".equals(cleaned) || "..".equals(cleaned)) {
            return "study-resource.pdf";
        }
        if (!cleaned.toLowerCase(Locale.ROOT).endsWith(".pdf")) {
            cleaned = cleaned + ".pdf";
        }
        return cleaned.length() > 120 ? cleaned.substring(cleaned.length() - 120) : cleaned;
    }
}
