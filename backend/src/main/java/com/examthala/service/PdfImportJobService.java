package com.examthala.service;

import com.examthala.dto.PagedResponse;
import com.examthala.dto.cbt.AnswerOptionDto;
import com.examthala.dto.pdf.FinalizePdfImportRequest;
import com.examthala.dto.pdf.PdfExtractedQuestionResponse;
import com.examthala.dto.pdf.PdfFinalizeResultResponse;
import com.examthala.dto.pdf.PdfImportJobProgressResponse;
import com.examthala.dto.pdf.PdfImportJobResponse;
import com.examthala.dto.pdf.UpdateExtractedQuestionRequest;
import com.examthala.entity.Examination;
import com.examthala.entity.PdfImportExtractedOption;
import com.examthala.entity.PdfImportExtractedQuestion;
import com.examthala.entity.PdfImportJob;
import com.examthala.entity.Question;
import com.examthala.entity.QuestionOption;
import com.examthala.exception.BadRequestException;
import com.examthala.exception.ConflictException;
import com.examthala.exception.ResourceNotFoundException;
import com.examthala.mapper.CbtMapper;
import com.examthala.mapper.PdfImportMapper;
import com.examthala.repository.PdfImportExtractedQuestionRepository;
import com.examthala.repository.PdfImportJobOcrPageRepository;
import com.examthala.repository.PdfImportJobRepository;
import com.examthala.repository.QuestionRepository;
import com.examthala.security.AuthenticatedUser;
import com.examthala.service.pdf.PdfExtractionWorker;
import com.examthala.service.pdf.PdfStorageService;
import com.examthala.service.pdf.PdfUploadValidator;
import com.examthala.service.pdf.QuestionDuplicateDetector;
import jakarta.persistence.criteria.Predicate;
import java.io.InputStream;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

/**
 * Administrative service orchestrating secure PDF upload, job lifecycle management,
 * manual question verification, duplicate checks, and transactional idempotent import
 * into the Phase 4 question bank.
 */
@Service
public class PdfImportJobService {

    private static final Set<String> VALID_LANGUAGES = Set.of("en", "ta", "bilingual");
    private static final Set<String> VALID_STATUSES = Set.of(
            "uploading", "extracting", "ready_for_verification", "failed", "cancelled", "completed"
    );
    private static final Map<String, String> SORT_FIELDS = Map.of(
            "createdAt", "createdAt",
            "updatedAt", "updatedAt",
            "status", "status",
            "totalPages", "totalPages",
            "sanitizedFileName", "sanitizedFileName"
    );
    private static final BigDecimal DEFAULT_IMPORT_MARKS = new BigDecimal("1.50");
    private static final BigDecimal DEFAULT_IMPORT_NEGATIVE = BigDecimal.ZERO.setScale(2);

    private final PdfImportJobRepository jobRepository;
    private final PdfImportJobOcrPageRepository ocrPageRepository;
    private final PdfImportExtractedQuestionRepository extractedQuestionRepository;
    private final QuestionRepository questionRepository;
    private final TaxonomyAndExamService taxonomyAndExamService;
    private final PdfUploadValidator uploadValidator;
    private final PdfStorageService storageService;
    private final PdfExtractionWorker extractionWorker;
    private final QuestionDuplicateDetector duplicateDetector;
    private final PdfImportMapper pdfMapper;
    private final CbtMapper cbtMapper;
    private final ContentQueryHelper queryHelper;
    private final AuditLogService auditLogService;

    public PdfImportJobService(
            PdfImportJobRepository jobRepository,
            PdfImportJobOcrPageRepository ocrPageRepository,
            PdfImportExtractedQuestionRepository extractedQuestionRepository,
            QuestionRepository questionRepository,
            TaxonomyAndExamService taxonomyAndExamService,
            PdfUploadValidator uploadValidator,
            PdfStorageService storageService,
            PdfExtractionWorker extractionWorker,
            QuestionDuplicateDetector duplicateDetector,
            PdfImportMapper pdfMapper,
            CbtMapper cbtMapper,
            ContentQueryHelper queryHelper,
            AuditLogService auditLogService
    ) {
        this.jobRepository = jobRepository;
        this.ocrPageRepository = ocrPageRepository;
        this.extractedQuestionRepository = extractedQuestionRepository;
        this.questionRepository = questionRepository;
        this.taxonomyAndExamService = taxonomyAndExamService;
        this.uploadValidator = uploadValidator;
        this.storageService = storageService;
        this.extractionWorker = extractionWorker;
        this.duplicateDetector = duplicateDetector;
        this.pdfMapper = pdfMapper;
        this.cbtMapper = cbtMapper;
        this.queryHelper = queryHelper;
        this.auditLogService = auditLogService;
    }

    @Transactional
    public PdfImportJobResponse createImportJob(
            MultipartFile file,
            String examinationId,
            String subject,
            String language,
            boolean copyrightAcknowledged
    ) {
        if (!copyrightAcknowledged) {
            throw new BadRequestException("Copyright authorization must be acknowledged before uploading a PDF.");
        }
        String normLang = queryHelper.normalizeFilter(language, VALID_LANGUAGES, "language");
        if (normLang == null) {
            throw new BadRequestException("Language must be en, ta, or bilingual.");
        }
        String cleanSubject = queryHelper.trimRequired(subject, "Subject");
        Examination exam = taxonomyAndExamService.findExaminationOrThrow(examinationId);
        PdfUploadValidator.ValidatedPdf validated = uploadValidator.validate(file);
        AuthenticatedUser actor = queryHelper.currentActor();

        String jobId = UUID.randomUUID().toString();
        String storageKey = storageService.store(jobId, validated.content());

        try {
            PdfImportJob job = new PdfImportJob();
            job.setId(jobId);
            job.setExamination(exam);
            job.setSubject(cleanSubject);
            job.setLanguage(normLang);
            job.setOriginalFileName(validated.originalFileName());
            job.setSanitizedFileName(validated.sanitizedFileName());
            job.setStorageKey(storageKey);
            job.setFileSizeBytes(validated.fileSizeBytes());
            job.setFileSizeMb(validated.fileSizeMb());
            job.setSha256Checksum(validated.sha256Checksum());
            job.setContentType(validated.contentType());
            job.setTotalPages(validated.totalPages());
            job.setProcessedPages(0);
            job.setCopyrightAcknowledged(true);
            job.setStatus("extracting");
            job.setLastHeartbeatAt(Instant.now());
            job.setCreatedByUserId(actor != null ? actor.getId() : null);

            PdfImportJob saved = jobRepository.saveAndFlush(job);
            auditLogService.record(
                    "PDF_IMPORT_CREATED",
                    "pdf_import_job",
                    saved.getId(),
                    saved.getSanitizedFileName(),
                    "Uploaded PDF (" + saved.getFileSizeMb() + " MB, " + saved.getTotalPages() + " pages) for extraction."
            );

            dispatchAfterCommit(saved.getId());
            return pdfMapper.toJobResponse(saved, true, true);
        } catch (RuntimeException ex) {
            // Avoid orphaned files if database persistence fails
            storageService.deleteIfExists(storageKey);
            throw ex;
        }
    }

    @Transactional(readOnly = true)
    public PagedResponse<PdfImportJobResponse> listJobs(
            String examinationId,
            String status,
            String language,
            String search,
            int page,
            int size,
            String sortBy,
            String sortDir
    ) {
        String normExamId = queryHelper.trimToNull(examinationId);
        String normStatus = queryHelper.normalizeFilter(status, VALID_STATUSES, "status");
        String normLang = queryHelper.normalizeFilter(language, VALID_LANGUAGES, "language");
        String normSearch = queryHelper.normalizeSearchQuery(search);

        Pageable pageable = queryHelper.buildPageable(
                page, size, sortBy, sortDir, SORT_FIELDS, "createdAt", Sort.Direction.DESC);

        Specification<PdfImportJob> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (normExamId != null) {
                predicates.add(cb.equal(root.get("examination").get("id"), normExamId));
            }
            if (normStatus != null) {
                predicates.add(cb.equal(root.get("status"), normStatus));
            }
            if (normLang != null) {
                predicates.add(cb.equal(root.get("language"), normLang));
            }
            if (normSearch != null) {
                String pattern = queryHelper.escapeLikePattern(normSearch);
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("sanitizedFileName")), pattern, '\\'),
                        cb.like(cb.lower(root.get("subject")), pattern, '\\')
                ));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<PdfImportJob> result = jobRepository.findAll(spec, pageable);
        List<PdfImportJobResponse> items = result.getContent().stream()
                .map(job -> pdfMapper.toJobResponse(job, false, job.getFilePurgedAt() == null && storageService.exists(job.getStorageKey())))
                .toList();
        return new PagedResponse<>(
                items, result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public PdfImportJobResponse getJob(String jobId) {
        PdfImportJob job = findJobOrThrow(jobId);
        boolean fileAvailable = job.getFilePurgedAt() == null && storageService.exists(job.getStorageKey());
        return pdfMapper.toJobResponse(job, true, fileAvailable);
    }

    @Transactional(readOnly = true)
    public PdfImportJobProgressResponse getJobProgress(String jobId) {
        return pdfMapper.toProgressResponse(findJobOrThrow(jobId));
    }

    @Transactional(readOnly = true)
    public List<PdfExtractedQuestionResponse> getExtractedQuestions(String jobId) {
        findJobOrThrow(jobId);
        return extractedQuestionRepository
                .findByJobIdOrderBySourcePageNumberAscQuestionNumberInPaperAsc(jobId)
                .stream()
                .map(pdfMapper::toExtractedQuestionResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public DownloadPayload openJobPdfStream(String jobId) {
        PdfImportJob job = findJobOrThrow(jobId);
        if (job.getFilePurgedAt() != null || !storageService.exists(job.getStorageKey())) {
            throw new ResourceNotFoundException("Stored PDF file is no longer available for download.");
        }
        InputStream stream = storageService.openStream(job.getStorageKey());
        return new DownloadPayload(job.getSanitizedFileName(), job.getFileSizeBytes(), stream);
    }

    @Transactional
    public PdfImportJobResponse cancelJob(String jobId) {
        PdfImportJob job = jobRepository.findByIdForUpdate(jobId)
                .orElseThrow(() -> new ResourceNotFoundException("PDF import job not found: " + jobId));
        if ("completed".equals(job.getStatus())) {
            throw new ConflictException("Completed PDF import jobs cannot be cancelled.");
        }
        if ("cancelled".equals(job.getStatus())) {
            return pdfMapper.toJobResponse(job, true, job.getFilePurgedAt() == null && storageService.exists(job.getStorageKey()));
        }
        job.setCancelRequested(true);
        job.setStatus("cancelled");
        job.setErrorMessage("Cancelled by administrator.");
        job.setLastHeartbeatAt(Instant.now());
        PdfImportJob saved = jobRepository.saveAndFlush(job);

        auditLogService.record(
                "PDF_IMPORT_CANCELLED",
                "pdf_import_job",
                saved.getId(),
                saved.getSanitizedFileName(),
                "Cancelled PDF extraction job."
        );
        return pdfMapper.toJobResponse(saved, true, saved.getFilePurgedAt() == null && storageService.exists(saved.getStorageKey()));
    }

    @Transactional
    public PdfImportJobResponse retryJob(String jobId) {
        PdfImportJob job = jobRepository.findByIdForUpdate(jobId)
                .orElseThrow(() -> new ResourceNotFoundException("PDF import job not found: " + jobId));

        if (!"failed".equals(job.getStatus()) && !"cancelled".equals(job.getStatus())) {
            throw new ConflictException("Only failed or cancelled PDF import jobs can be retried.");
        }
        if (job.getFilePurgedAt() != null || !storageService.exists(job.getStorageKey())) {
            throw new ConflictException("Stored PDF file has been purged or is missing. Upload the PDF again.");
        }
        if (extractedQuestionRepository.countByJobIdAndPromotedQuestionIdIsNotNull(jobId) > 0) {
            throw new ConflictException("Cannot re-run extraction because questions from this job were already imported.");
        }

        // Clear prior partial extraction rows cleanly before re-running
        extractedQuestionRepository.deleteByJobId(jobId);
        ocrPageRepository.deleteByJobId(jobId);
        job.getExtractedQuestions().clear();
        job.getOcrPages().clear();
        jobRepository.flush();

        job.setStatus("extracting");
        job.setCancelRequested(false);
        job.setProcessedPages(0);
        job.setOcrAttempted(false);
        job.setErrorMessage(null);
        job.setRetryCount(job.getRetryCount() + 1);
        job.setLastHeartbeatAt(Instant.now());

        PdfImportJob saved = jobRepository.saveAndFlush(job);
        auditLogService.record(
                "PDF_IMPORT_RETRIED",
                "pdf_import_job",
                saved.getId(),
                saved.getSanitizedFileName(),
                "Queued retry attempt #" + saved.getRetryCount() + "."
        );

        dispatchAfterCommit(saved.getId());
        return pdfMapper.toJobResponse(saved, true, true);
    }

    @Transactional
    public PdfExtractedQuestionResponse updateExtractedQuestion(
            String jobId,
            String extractedId,
            UpdateExtractedQuestionRequest request
    ) {
        PdfImportJob job = findJobOrThrow(jobId);
        if ("uploading".equals(job.getStatus()) || "extracting".equals(job.getStatus())) {
            throw new ConflictException("Wait for extraction to finish or cancel before editing extracted questions.");
        }

        PdfImportExtractedQuestion eq = extractedQuestionRepository.findByIdAndJobId(extractedId, jobId)
                .orElseThrow(() -> new ResourceNotFoundException("Extracted question not found: " + extractedId));
        if (eq.getPromotedQuestionId() != null) {
            throw new ConflictException("This extracted question has already been imported into the Question Bank.");
        }

        if (request.textEn() != null) {
            eq.setTextEn(queryHelper.trimRequired(request.textEn(), "English question text"));
        }
        if (request.textTa() != null) {
            eq.setTextTa(queryHelper.trimToNull(request.textTa()));
        }
        if (request.subject() != null && !request.subject().isBlank()) {
            eq.setSubject(request.subject().trim());
        }
        if (request.topic() != null && !request.topic().isBlank()) {
            eq.setTopic(request.topic().trim());
        }
        if (request.difficulty() != null && !request.difficulty().isBlank()) {
            eq.setDifficulty(request.difficulty().trim().toLowerCase(Locale.ROOT));
        }
        if (request.explanationEn() != null) {
            eq.setExplanationEn(queryHelper.trimToNull(request.explanationEn()));
        }
        if (request.explanationTa() != null) {
            eq.setExplanationTa(queryHelper.trimToNull(request.explanationTa()));
        }

        Map<String, String> incomingToResolvedOptionId = new HashMap<>();
        if (request.options() != null) {
            replaceExtractedOptions(eq, request.options(), incomingToResolvedOptionId);
        }

        if (request.shouldClearCorrectOption()) {
            eq.setCorrectOptionId(null);
        } else if (request.correctOptionId() != null && !request.correctOptionId().isBlank()) {
            String rawOptId = request.correctOptionId().trim();
            String resolved = incomingToResolvedOptionId.getOrDefault(rawOptId, rawOptId);
            boolean exists = eq.getOptions().stream().anyMatch(o -> o.getId().equals(resolved));
            if (!exists) {
                throw new BadRequestException("correctOptionId must match one of this question's options.");
            }
            eq.setCorrectOptionId(resolved);
        } else if (eq.getCorrectOptionId() != null) {
            // Ensure existing correctOptionId still matches after option edits
            String currentCorrect = eq.getCorrectOptionId();
            boolean stillExists = eq.getOptions().stream().anyMatch(o -> o.getId().equals(currentCorrect));
            if (!stillExists) {
                eq.setCorrectOptionId(null);
            }
        }

        if (request.shouldClearWarning()) {
            eq.setExtractionWarning(null);
        } else if (request.extractionWarning() != null) {
            eq.setExtractionWarning(queryHelper.trimToNull(request.extractionWarning()));
        }

        // Recompute duplicate similarity against existing non-archived question bank records
        List<QuestionDuplicateDetector.CandidateRecord> candidates =
                questionRepository.findByExaminationIdAndArchivedFalse(job.getExamination().getId()).stream()
                        .map(q -> new QuestionDuplicateDetector.CandidateRecord(
                                q.getId(),
                                q.getTextEn(),
                                q.getOptions().stream().map(QuestionOption::getTextEn).toList()
                        ))
                        .toList();
        List<String> optTexts = eq.getOptions().stream().map(PdfImportExtractedOption::getTextEn).toList();
        QuestionDuplicateDetector.DuplicateMatch dup =
                duplicateDetector.findBestMatch(eq.getTextEn(), optTexts, candidates);
        eq.setDuplicateSimilarityPercent(dup.similarityPercent());
        eq.setDuplicateMatchedQuestionId(dup.matchedQuestionId());

        // Compute honest verification status
        boolean hasWarning = eq.getExtractionWarning() != null && !eq.getExtractionWarning().isBlank();
        if (eq.getOptions().size() < 2) {
            eq.setVerificationStatus("extraction_error");
        } else if (eq.getCorrectOptionId() == null) {
            eq.setVerificationStatus("missing_answer");
        } else if (hasWarning) {
            eq.setVerificationStatus("needs_review");
        } else {
            eq.setVerificationStatus("verified");
        }

        PdfImportExtractedQuestion saved = extractedQuestionRepository.saveAndFlush(eq);
        return pdfMapper.toExtractedQuestionResponse(saved);
    }

    /**
     * Transactionally and idempotently promotes manually verified extracted questions into the
     * Phase 4 Question Bank. Repeated calls cannot create duplicate questions.
     */
    @Transactional
    public PdfFinalizeResultResponse finalizeJob(String jobId, FinalizePdfImportRequest request) {
        AuthenticatedUser actor = queryHelper.currentActor();
        PdfImportJob job = jobRepository.findByIdForUpdate(jobId)
                .orElseThrow(() -> new ResourceNotFoundException("PDF import job not found: " + jobId));

        if ("uploading".equals(job.getStatus()) || "extracting".equals(job.getStatus())) {
            throw new ConflictException("PDF extraction is still running. Wait until it is ready for verification.");
        }
        if ("cancelled".equals(job.getStatus()) || "failed".equals(job.getStatus())) {
            throw new ConflictException("Cannot finalize questions from a " + job.getStatus() + " PDF import job.");
        }

        BigDecimal marks = request != null && request.defaultMarks() != null
                ? request.defaultMarks()
                : DEFAULT_IMPORT_MARKS;
        BigDecimal negativeMarks = request != null && request.defaultNegativeMarks() != null
                ? request.defaultNegativeMarks()
                : DEFAULT_IMPORT_NEGATIVE;

        Set<String> targetIds = request != null
                && request.extractedQuestionIds() != null
                && !request.extractedQuestionIds().isEmpty()
                ? new HashSet<>(request.extractedQuestionIds())
                : null;

        List<PdfImportExtractedQuestion> allExtracted =
                extractedQuestionRepository.findByJobIdOrderBySourcePageNumberAscQuestionNumberInPaperAsc(jobId);

        // Guard against duplicate insertion from repeated or concurrent calls using normalized fingerprints
        Set<String> existingFingerprintsForJob = new HashSet<>();
        for (Question existing : questionRepository.findByPdfImportJobId(jobId)) {
            List<String> optTexts = existing.getOptions().stream().map(QuestionOption::getTextEn).toList();
            existingFingerprintsForJob.add(duplicateDetector.normalizeFingerprint(existing.getTextEn(), optTexts));
        }

        List<String> importedIds = new ArrayList<>();
        List<PdfFinalizeResultResponse.SkippedItemDto> skipped = new ArrayList<>();
        String actorId = actor != null ? actor.getId() : null;

        for (PdfImportExtractedQuestion eq : allExtracted) {
            if (targetIds != null && !targetIds.contains(eq.getId())) {
                continue;
            }
            if (eq.getPromotedQuestionId() != null) {
                skipped.add(new PdfFinalizeResultResponse.SkippedItemDto(
                        eq.getId(), eq.getQuestionNumberInPaper(), "Already imported into the Question Bank."));
                continue;
            }
            if (eq.getOptions().size() < 2) {
                skipped.add(new PdfFinalizeResultResponse.SkippedItemDto(
                        eq.getId(), eq.getQuestionNumberInPaper(), "Fewer than 2 valid answer options."));
                continue;
            }
            if (eq.getCorrectOptionId() == null) {
                skipped.add(new PdfFinalizeResultResponse.SkippedItemDto(
                        eq.getId(), eq.getQuestionNumberInPaper(), "Missing manually assigned correct answer."));
                continue;
            }
            if (eq.getExtractionWarning() != null && !eq.getExtractionWarning().isBlank()) {
                skipped.add(new PdfFinalizeResultResponse.SkippedItemDto(
                        eq.getId(), eq.getQuestionNumberInPaper(), "Unresolved extraction/OCR warning must be cleared first."));
                continue;
            }
            if (!"verified".equals(eq.getVerificationStatus())) {
                skipped.add(new PdfFinalizeResultResponse.SkippedItemDto(
                        eq.getId(), eq.getQuestionNumberInPaper(), "Question status is '" + eq.getVerificationStatus() + "', not 'verified'."));
                continue;
            }

            List<PdfImportExtractedOption> sortedOpts = eq.getOptions().stream()
                    .sorted(Comparator.comparingInt(PdfImportExtractedOption::getOptionOrder))
                    .toList();
            boolean validKey = sortedOpts.stream().anyMatch(o -> o.getId().equals(eq.getCorrectOptionId()));
            if (!validKey) {
                skipped.add(new PdfFinalizeResultResponse.SkippedItemDto(
                        eq.getId(), eq.getQuestionNumberInPaper(), "Assigned correctOptionId does not match any option."));
                continue;
            }

            String fingerprint = duplicateDetector.normalizeFingerprint(
                    eq.getTextEn(), sortedOpts.stream().map(PdfImportExtractedOption::getTextEn).toList());
            if (!existingFingerprintsForJob.add(fingerprint)) {
                skipped.add(new PdfFinalizeResultResponse.SkippedItemDto(
                        eq.getId(), eq.getQuestionNumberInPaper(), "Duplicate question content already imported from this PDF job."));
                continue;
            }

            Question q = new Question();
            q.setExamination(job.getExamination());
            q.setSubject(eq.getSubject());
            q.setTopic(eq.getTopic());
            q.setDifficulty(eq.getDifficulty());
            q.setLanguage(job.getLanguage());
            q.setSource("pdf_import");
            q.setPdfImportJobId(job.getId());
            q.setSourcePageNumber(eq.getSourcePageNumber());
            q.setTextEn(eq.getTextEn());
            q.setTextTa(eq.getTextTa());
            q.setExplanationEn(eq.getExplanationEn());
            q.setExplanationTa(eq.getExplanationTa());
            q.setMarks(marks);
            q.setNegativeMarks(negativeMarks);
            q.setVerificationStatus("verified");
            q.setDuplicateSimilarityPercent(eq.getDuplicateSimilarityPercent());
            q.setExtractionWarning(null);
            q.setArchived(false);
            q.setCreatedByUserId(actorId);
            q.setUpdatedByUserId(actorId);

            String newCorrectOptionId = null;
            for (PdfImportExtractedOption srcOpt : sortedOpts) {
                String newOptId = UUID.randomUUID().toString();
                if (srcOpt.getId().equals(eq.getCorrectOptionId())) {
                    newCorrectOptionId = newOptId;
                }
                QuestionOption opt = new QuestionOption();
                opt.setId(newOptId);
                opt.setQuestion(q);
                opt.setOptionOrder(srcOpt.getOptionOrder());
                opt.setLabel(srcOpt.getLabel());
                opt.setTextEn(srcOpt.getTextEn());
                opt.setTextTa(srcOpt.getTextTa());
                q.getOptions().add(opt);
            }
            q.setCorrectOptionId(newCorrectOptionId);

            Question savedQ = questionRepository.saveAndFlush(q);
            eq.setPromotedQuestionId(savedQ.getId());
            extractedQuestionRepository.save(eq);
            importedIds.add(savedQ.getId());
        }

        long totalCount = allExtracted.size();
        long promotedCount = allExtracted.stream().filter(e -> e.getPromotedQuestionId() != null).count();
        if (totalCount > 0 && promotedCount == totalCount) {
            job.setStatus("completed");
            job.setCompletedAt(Instant.now());
            jobRepository.save(job);
        }

        if (!importedIds.isEmpty()) {
            auditLogService.record(
                    "PDF_IMPORT_FINALIZED",
                    "pdf_import_job",
                    job.getId(),
                    job.getSanitizedFileName(),
                    "Imported " + importedIds.size() + " verified question(s) to Question Bank; skipped " + skipped.size() + "."
            );
        }

        return new PdfFinalizeResultResponse(
                job.getId(),
                job.getStatus(),
                importedIds.size(),
                skipped.size(),
                importedIds,
                skipped
        );
    }

    private void replaceExtractedOptions(
            PdfImportExtractedQuestion eq,
            List<AnswerOptionDto> optionDtos,
            Map<String, String> incomingToResolved
    ) {
        if (optionDtos.size() < 2 || optionDtos.size() > 6) {
            throw new BadRequestException("Options must contain between 2 and 6 items.");
        }
        Set<String> seenEnglish = new HashSet<>();
        eq.getOptions().clear();
        extractedQuestionRepository.flush();

        for (int i = 0; i < optionDtos.size(); i++) {
            AnswerOptionDto dto = optionDtos.get(i);
            String optTextEn = queryHelper.trimRequired(dto.textEn(), "Option " + (i + 1) + " text");
            if (!seenEnglish.add(optTextEn.toLowerCase(Locale.ROOT))) {
                throw new BadRequestException("Duplicate option text detected: '" + optTextEn + "'.");
            }
            String resolvedId = isValidUuid(dto.id()) ? dto.id().trim() : UUID.randomUUID().toString();
            if (dto.id() != null && !dto.id().isBlank()) {
                incomingToResolved.put(dto.id().trim(), resolvedId);
            }
            String label = dto.label() != null && !dto.label().isBlank()
                    ? dto.label().trim()
                    : cbtMapper.optionLabelForIndex(i);

            PdfImportExtractedOption opt = new PdfImportExtractedOption();
            opt.setId(resolvedId);
            opt.setExtractedQuestion(eq);
            opt.setOptionOrder(i + 1);
            opt.setLabel(label);
            opt.setTextEn(optTextEn);
            opt.setTextTa(queryHelper.trimToNull(dto.textTa()));
            eq.getOptions().add(opt);
        }
    }

    private void dispatchAfterCommit(String jobId) {
        Runnable trigger = () -> {
            try {
                extractionWorker.processJobAsync(jobId);
            } catch (TaskRejectedException ex) {
                markQueueRejected(jobId);
            }
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    trigger.run();
                }
            });
        } else {
            trigger.run();
        }
    }

    private void markQueueRejected(String jobId) {
        jobRepository.findById(jobId).ifPresent(job -> {
            job.setStatus("failed");
            job.setErrorMessage("Extraction worker queue is currently full. Retry shortly.");
            job.setLastHeartbeatAt(Instant.now());
            jobRepository.save(job);
        });
    }

    private boolean isValidUuid(String raw) {
        if (raw == null || raw.isBlank()) {
            return false;
        }
        try {
            UUID.fromString(raw.trim());
            return true;
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    PdfImportJob findJobOrThrow(String jobId) {
        return jobRepository.findById(jobId)
                .orElseThrow(() -> new ResourceNotFoundException("PDF import job not found: " + jobId));
    }

    public record DownloadPayload(String fileName, long contentLength, InputStream stream) {}
}
