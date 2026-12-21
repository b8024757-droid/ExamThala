package com.examthala.controller;

import com.examthala.config.OpenApiConfig;
import com.examthala.dto.PagedResponse;
import com.examthala.dto.pdf.FinalizePdfImportRequest;
import com.examthala.dto.pdf.PdfExtractedQuestionResponse;
import com.examthala.dto.pdf.PdfFinalizeResultResponse;
import com.examthala.dto.pdf.PdfImportJobProgressResponse;
import com.examthala.dto.pdf.PdfImportJobResponse;
import com.examthala.dto.pdf.UpdateExtractedQuestionRequest;
import com.examthala.service.PdfImportJobService;
import com.examthala.service.pdf.OcrProvider;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/**
 * Administrative PDF question import, extraction progress, local OCR availability,
 * manual verification, and idempotent Question Bank finalization endpoints.
 * Internal storage keys and filesystem paths are never exposed in responses.
 */
@RestController
@RequestMapping("/api/v1/admin/pdf-imports")
@Tag(name = "Admin PDF Imports", description = "Secure PDF upload, background extraction, local Tesseract OCR status, manual verification, and Question Bank import.")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME_NAME)
@PreAuthorize("hasAuthority('question_bank:verify')")
public class AdminPdfImportController {

    private final PdfImportJobService pdfImportJobService;
    private final OcrProvider ocrProvider;

    public AdminPdfImportController(PdfImportJobService pdfImportJobService, OcrProvider ocrProvider) {
        this.pdfImportJobService = pdfImportJobService;
        this.ocrProvider = ocrProvider;
    }

    @GetMapping("/ocr-status")
    @Operation(summary = "Check local Tesseract OCR installation and language model availability")
    public OcrProvider.OcrAvailability getOcrStatus(
            @RequestParam(defaultValue = "bilingual") String language
    ) {
        return ocrProvider.checkAvailability(language);
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.ACCEPTED)
    @Operation(summary = "Upload a validated PDF question paper and start background extraction")
    public PdfImportJobResponse uploadPdf(
            @RequestParam("file") MultipartFile file,
            @RequestParam("examinationId") String examinationId,
            @RequestParam("subject") String subject,
            @RequestParam("language") String language,
            @RequestParam("copyrightAcknowledged") boolean copyrightAcknowledged
    ) {
        return pdfImportJobService.createImportJob(file, examinationId, subject, language, copyrightAcknowledged);
    }

    @GetMapping
    @Operation(summary = "Search, filter, sort, and paginate PDF import jobs")
    public PagedResponse<PdfImportJobResponse> listJobs(
            @RequestParam(required = false) String examinationId,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String language,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir
    ) {
        return pdfImportJobService.listJobs(examinationId, status, language, q, page, size, sortBy, sortDir);
    }

    @GetMapping("/{jobId}")
    @Operation(summary = "Retrieve PDF import job metadata, summary counts, and OCR page diagnostics")
    public PdfImportJobResponse getJob(@PathVariable String jobId) {
        return pdfImportJobService.getJob(jobId);
    }

    @GetMapping("/{jobId}/progress")
    @Operation(summary = "Poll lightweight page-by-page extraction progress for a PDF import job")
    public PdfImportJobProgressResponse getJobProgress(@PathVariable String jobId) {
        return pdfImportJobService.getJobProgress(jobId);
    }

    @GetMapping("/{jobId}/extracted")
    @Operation(summary = "List extracted draft questions awaiting manual answer assignment and verification")
    public List<PdfExtractedQuestionResponse> listExtractedQuestions(@PathVariable String jobId) {
        return pdfImportJobService.getExtractedQuestions(jobId);
    }

    @GetMapping("/{jobId}/file")
    @Operation(summary = "Download the authorized source PDF file as an attachment")
    public ResponseEntity<InputStreamResource> downloadPdf(@PathVariable String jobId) {
        PdfImportJobService.DownloadPayload payload = pdfImportJobService.openJobPdfStream(jobId);
        String safeFileName = sanitizeAttachmentFileName(payload.fileName());
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .contentLength(payload.contentLength())
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + safeFileName + "\"")
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(new InputStreamResource(payload.stream()));
    }

    @PostMapping("/{jobId}/cancel")
    @Operation(summary = "Request cooperative cancellation of an active PDF extraction job")
    public PdfImportJobResponse cancelJob(@PathVariable String jobId) {
        return pdfImportJobService.cancelJob(jobId);
    }

    @PostMapping("/{jobId}/retry")
    @ResponseStatus(HttpStatus.ACCEPTED)
    @Operation(summary = "Retry a failed or cancelled PDF extraction job from the stored PDF")
    public PdfImportJobResponse retryJob(@PathVariable String jobId) {
        return pdfImportJobService.retryJob(jobId);
    }

    @PatchMapping("/{jobId}/extracted/{extractedId}")
    @Operation(summary = "Manually edit an extracted question, assign its correct answer, and update verification status")
    public PdfExtractedQuestionResponse updateExtractedQuestion(
            @PathVariable String jobId,
            @PathVariable String extractedId,
            @Valid @RequestBody UpdateExtractedQuestionRequest request
    ) {
        return pdfImportJobService.updateExtractedQuestion(jobId, extractedId, request);
    }

    @PostMapping("/{jobId}/finalize")
    @Operation(summary = "Idempotently promote verified extracted questions into the Phase 4 Question Bank")
    public PdfFinalizeResultResponse finalizeJob(
            @PathVariable String jobId,
            @Valid @RequestBody(required = false) FinalizePdfImportRequest request
    ) {
        return pdfImportJobService.finalizeJob(jobId, request);
    }

    private String sanitizeAttachmentFileName(String raw) {
        if (raw == null || raw.isBlank()) {
            return "question-paper.pdf";
        }
        String cleaned = raw.replaceAll("[^A-Za-z0-9._-]", "_");
        if (cleaned.isBlank() || ".".equals(cleaned) || "..".equals(cleaned)) {
            return "question-paper.pdf";
        }
        if (!cleaned.toLowerCase(java.util.Locale.ROOT).endsWith(".pdf")) {
            cleaned = cleaned + ".pdf";
        }
        return cleaned.length() > 120 ? cleaned.substring(cleaned.length() - 120) : cleaned;
    }
}
