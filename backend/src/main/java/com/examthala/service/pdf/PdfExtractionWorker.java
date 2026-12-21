package com.examthala.service.pdf;

import com.examthala.config.AppProperties;
import com.examthala.entity.PdfImportExtractedOption;
import com.examthala.entity.PdfImportExtractedQuestion;
import com.examthala.entity.PdfImportJob;
import com.examthala.entity.PdfImportJobOcrPage;
import com.examthala.entity.Question;
import com.examthala.entity.QuestionOption;
import com.examthala.repository.PdfImportExtractedQuestionRepository;
import com.examthala.repository.PdfImportJobOcrPageRepository;
import com.examthala.repository.PdfImportJobRepository;
import com.examthala.repository.QuestionRepository;
import java.io.IOException;
import java.io.InputStream;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Asynchronous background worker processing PDF question-paper extraction page by page.
 * Persists real progress to MySQL after every page, checks cancellation and timeout bounds,
 * delegates scanned pages safely to {@link OcrProvider}, and never fabricates questions.
 */
@Component
public class PdfExtractionWorker {

    private static final Logger log = LoggerFactory.getLogger(PdfExtractionWorker.class);

    private final PdfImportJobRepository jobRepository;
    private final PdfImportJobOcrPageRepository ocrPageRepository;
    private final PdfImportExtractedQuestionRepository extractedQuestionRepository;
    private final QuestionRepository questionRepository;
    private final PdfStorageService storageService;
    private final OcrProvider ocrProvider;
    private final PdfQuestionTextParser questionParser;
    private final QuestionDuplicateDetector duplicateDetector;
    private final AppProperties appProperties;
    private final TransactionTemplate transactionTemplate;

    public PdfExtractionWorker(
            PdfImportJobRepository jobRepository,
            PdfImportJobOcrPageRepository ocrPageRepository,
            PdfImportExtractedQuestionRepository extractedQuestionRepository,
            QuestionRepository questionRepository,
            PdfStorageService storageService,
            OcrProvider ocrProvider,
            PdfQuestionTextParser questionParser,
            QuestionDuplicateDetector duplicateDetector,
            AppProperties appProperties,
            TransactionTemplate transactionTemplate
    ) {
        this.jobRepository = jobRepository;
        this.ocrPageRepository = ocrPageRepository;
        this.extractedQuestionRepository = extractedQuestionRepository;
        this.questionRepository = questionRepository;
        this.storageService = storageService;
        this.ocrProvider = ocrProvider;
        this.questionParser = questionParser;
        this.duplicateDetector = duplicateDetector;
        this.appProperties = appProperties;
        this.transactionTemplate = transactionTemplate;
    }

    @Async("pdfExtractionExecutor")
    public void processJobAsync(String jobId) {
        processJob(jobId);
    }

    public void processJob(String jobId) {
        JobSnapshot snapshot = transactionTemplate.execute(status -> claimJobForExtraction(jobId));
        if (snapshot == null) {
            return;
        }

        AppProperties.PdfProperties props = appProperties.pdf();
        int jobTimeoutSeconds = props != null ? props.effectiveJobTimeoutSeconds() : 300;
        int ocrMinChars = props != null ? props.effectiveOcrMinDigitalTextChars() : 40;
        int ocrMaxPages = props != null ? props.effectiveOcrMaxPages() : 25;
        Instant startedAt = Instant.now();

        OcrProvider.OcrAvailability ocrAvailability = ocrProvider.checkAvailability(snapshot.language());
        boolean ocrAttempted = false;
        int ocrPagesUsed = 0;
        int ocrUnavailableCount = 0;
        int ocrFailedCount = 0;
        List<PdfQuestionTextParser.PageText> extractedPages = new ArrayList<>();

        try (InputStream stream = storageService.openStream(snapshot.storageKey());
             PDDocument document = Loader.loadPDF(stream.readAllBytes())) {

            int totalPages = document.getNumberOfPages();
            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setSortByPosition(true);

            for (int pageNum = 1; pageNum <= totalPages; pageNum++) {
                if (isCancelled(jobId)) {
                    markCancelled(jobId);
                    return;
                }
                if (Duration.between(startedAt, Instant.now()).getSeconds() >= jobTimeoutSeconds) {
                    markFailed(jobId, "PDF extraction exceeded the configured timeout of " + jobTimeoutSeconds + " seconds. Retry or split the PDF.");
                    return;
                }

                stripper.setStartPage(pageNum);
                stripper.setEndPage(pageNum);
                String digitalText = stripper.getText(document);
                int nonWhitespaceChars = countNonWhitespace(digitalText);

                if (nonWhitespaceChars >= ocrMinChars) {
                    extractedPages.add(new PdfQuestionTextParser.PageText(pageNum, digitalText, false));
                } else {
                    ocrAttempted = true;
                    OcrProvider.OcrResult ocrResult;
                    if (!ocrAvailability.available()) {
                        ocrUnavailableCount++;
                        ocrResult = OcrProvider.OcrResult.unavailable(ocrAvailability.message());
                    } else if (ocrPagesUsed >= ocrMaxPages) {
                        ocrResult = OcrProvider.OcrResult.skipped(
                                "Skipped OCR on page " + pageNum + " (configured limit PDF_OCR_MAX_PAGES=" + ocrMaxPages + " reached)."
                        );
                    } else {
                        ocrPagesUsed++;
                        ocrResult = ocrProvider.extractPageText(document, pageNum - 1, snapshot.language());
                        if ("unavailable".equals(ocrResult.status())) {
                            ocrUnavailableCount++;
                        } else if ("failed".equals(ocrResult.status())) {
                            ocrFailedCount++;
                        }
                    }

                    recordOcrPage(jobId, pageNum, ocrResult);
                    String combined = (digitalText != null ? digitalText.trim() : "")
                            + (ocrResult.text() != null && !ocrResult.text().isBlank()
                            ? "\n" + ocrResult.text().trim()
                            : "");
                    extractedPages.add(new PdfQuestionTextParser.PageText(pageNum, combined, true));
                }

                final int processed = pageNum;
                final boolean attemptedSoFar = ocrAttempted;
                updateProgress(jobId, totalPages, processed, attemptedSoFar, ocrAvailability.available());
            }

            if (isCancelled(jobId)) {
                markCancelled(jobId);
                return;
            }

            List<PdfQuestionTextParser.ParsedQuestion> parsed =
                    questionParser.parse(extractedPages, snapshot.language());

            if (parsed.isEmpty()) {
                String message;
                if (ocrUnavailableCount > 0) {
                    message = "No extractable digital text was found and Tesseract OCR is unavailable ("
                            + ocrAvailability.message()
                            + "). Install Tesseract OCR with English/Tamil data and retry, or enter questions manually.";
                } else if (ocrFailedCount > 0) {
                    message = "OCR could not extract readable questions from the scanned pages. Check scan clarity or retry.";
                } else {
                    message = "No numbered questions matching standard formats (e.g. '1.', 'Q1.', '(A)/(B)') were detected in this PDF.";
                }
                markFailed(jobId, message);
                return;
            }

            boolean finalOcrAttempted = ocrAttempted;
            boolean finalOcrAvailable = ocrAvailability.available();
            transactionTemplate.executeWithoutResult(status ->
                    persistParsedQuestionsAndFinalize(snapshot, parsed, finalOcrAttempted, finalOcrAvailable));

        } catch (IOException ex) {
            log.warn("PDF extraction IO error for job {}: {}", jobId, ex.getMessage());
            markFailed(jobId, "Unable to read or parse the stored PDF document.");
        } catch (RuntimeException ex) {
            log.error("Unexpected PDF extraction error for job {}: {}", jobId, ex.getMessage());
            markFailed(jobId, "PDF extraction encountered an unexpected processing error. Retry the job.");
        }
    }

    private JobSnapshot claimJobForExtraction(String jobId) {
        PdfImportJob job = jobRepository.findByIdForUpdate(jobId).orElse(null);
        if (job == null || job.isCancelRequested()) {
            return null;
        }
        if (!"uploading".equals(job.getStatus()) && !"extracting".equals(job.getStatus())) {
            return null;
        }
        job.setStatus("extracting");
        job.setErrorMessage(null);
        job.setLastHeartbeatAt(Instant.now());
        jobRepository.saveAndFlush(job);
        return new JobSnapshot(
                job.getId(),
                job.getExamination().getId(),
                job.getSubject(),
                job.getLanguage(),
                job.getStorageKey()
        );
    }

    private boolean isCancelled(String jobId) {
        return Boolean.TRUE.equals(jobRepository.isCancelRequested(jobId).orElse(false));
    }

    private void recordOcrPage(String jobId, int pageNum, OcrProvider.OcrResult result) {
        transactionTemplate.executeWithoutResult(status -> {
            PdfImportJob job = jobRepository.findById(jobId).orElse(null);
            if (job == null) {
                return;
            }
            PdfImportJobOcrPage page = new PdfImportJobOcrPage();
            page.setId(UUID.randomUUID().toString());
            page.setJob(job);
            page.setPageNumber(pageNum);
            page.setOcrStatus(result.status());
            page.setNote(truncate(result.note(), 500));
            page.setProcessedAt(Instant.now());
            ocrPageRepository.save(page);
        });
    }

    private void updateProgress(
            String jobId,
            int totalPages,
            int processedPages,
            boolean ocrAttempted,
            boolean ocrAvailable
    ) {
        transactionTemplate.executeWithoutResult(status -> {
            PdfImportJob job = jobRepository.findByIdForUpdate(jobId).orElse(null);
            if (job == null || "cancelled".equals(job.getStatus())) {
                return;
            }
            job.setTotalPages(totalPages);
            job.setProcessedPages(processedPages);
            job.setOcrAttempted(ocrAttempted);
            job.setOcrAvailable(ocrAvailable);
            job.setLastHeartbeatAt(Instant.now());
            jobRepository.save(job);
        });
    }

    private void persistParsedQuestionsAndFinalize(
            JobSnapshot snapshot,
            List<PdfQuestionTextParser.ParsedQuestion> parsed,
            boolean ocrAttempted,
            boolean ocrAvailable
    ) {
        PdfImportJob job = jobRepository.findByIdForUpdate(snapshot.jobId()).orElse(null);
        if (job == null) {
            return;
        }
        if (job.isCancelRequested() || "cancelled".equals(job.getStatus())) {
            job.setStatus("cancelled");
            job.setLastHeartbeatAt(Instant.now());
            jobRepository.save(job);
            return;
        }

        List<QuestionDuplicateDetector.CandidateRecord> candidates = new ArrayList<>();
        for (Question existing : questionRepository.findByExaminationIdAndArchivedFalse(snapshot.examinationId())) {
            List<String> optTexts = existing.getOptions().stream()
                    .map(QuestionOption::getTextEn)
                    .toList();
            candidates.add(new QuestionDuplicateDetector.CandidateRecord(
                    existing.getId(), existing.getTextEn(), optTexts));
        }

        List<PdfImportExtractedQuestion> entities = new ArrayList<>(parsed.size());
        for (PdfQuestionTextParser.ParsedQuestion pq : parsed) {
            List<String> optTexts = pq.options().stream()
                    .map(PdfQuestionTextParser.ParsedOption::textEn)
                    .toList();
            QuestionDuplicateDetector.DuplicateMatch dup =
                    duplicateDetector.findBestMatch(pq.textEn(), optTexts, candidates);

            PdfImportExtractedQuestion eq = new PdfImportExtractedQuestion();
            eq.setJob(job);
            eq.setSourcePageNumber(pq.sourcePageNumber());
            eq.setQuestionNumberInPaper(pq.questionNumberInPaper());
            eq.setTextEn(pq.textEn());
            eq.setTextTa(pq.textTa());
            // Mandatory security & editorial invariant: ALWAYS null until manually selected by admin.
            eq.setCorrectOptionId(null);
            eq.setSubject(snapshot.subject());
            eq.setTopic("Unclassified");
            eq.setDifficulty("moderate");
            eq.setExplanationEn(null);
            eq.setExplanationTa(null);
            eq.setVerificationStatus(pq.verificationStatus());
            eq.setDuplicateSimilarityPercent(dup.similarityPercent());
            eq.setDuplicateMatchedQuestionId(dup.matchedQuestionId());
            eq.setExtractionWarning(pq.extractionWarning());
            eq.setPromotedQuestionId(null);

            for (int i = 0; i < pq.options().size(); i++) {
                PdfQuestionTextParser.ParsedOption po = pq.options().get(i);
                PdfImportExtractedOption opt = new PdfImportExtractedOption();
                opt.setId(UUID.randomUUID().toString());
                opt.setExtractedQuestion(eq);
                opt.setOptionOrder(i + 1);
                opt.setLabel(po.label());
                opt.setTextEn(po.textEn());
                opt.setTextTa(po.textTa());
                eq.getOptions().add(opt);
            }
            entities.add(eq);
            // Also compare subsequent questions in the same paper against earlier ones
            candidates.add(new QuestionDuplicateDetector.CandidateRecord(null, pq.textEn(), optTexts));
        }

        extractedQuestionRepository.saveAllAndFlush(entities);
        job.setOcrAttempted(ocrAttempted);
        job.setOcrAvailable(ocrAvailable);
        job.setStatus("ready_for_verification");
        job.setErrorMessage(null);
        job.setLastHeartbeatAt(Instant.now());
        jobRepository.saveAndFlush(job);
    }

    private void markCancelled(String jobId) {
        transactionTemplate.executeWithoutResult(status -> {
            PdfImportJob job = jobRepository.findByIdForUpdate(jobId).orElse(null);
            if (job == null) {
                return;
            }
            if (!"completed".equals(job.getStatus())) {
                job.setStatus("cancelled");
                job.setErrorMessage("Cancelled by administrator.");
                job.setLastHeartbeatAt(Instant.now());
                jobRepository.save(job);
            }
        });
    }

    private void markFailed(String jobId, String errorMessage) {
        transactionTemplate.executeWithoutResult(status -> {
            PdfImportJob job = jobRepository.findByIdForUpdate(jobId).orElse(null);
            if (job == null || "cancelled".equals(job.getStatus()) || "completed".equals(job.getStatus())) {
                return;
            }
            job.setStatus("failed");
            job.setErrorMessage(truncate(errorMessage, 1000));
            job.setLastHeartbeatAt(Instant.now());
            jobRepository.save(job);
        });
    }

    private int countNonWhitespace(String text) {
        if (text == null) {
            return 0;
        }
        int count = 0;
        for (int i = 0; i < text.length(); i++) {
            if (!Character.isWhitespace(text.charAt(i))) {
                count++;
            }
        }
        return count;
    }

    private String truncate(String s, int max) {
        if (s == null) {
            return null;
        }
        return s.length() <= max ? s : s.substring(0, max - 3) + "...";
    }

    private record JobSnapshot(
            String jobId,
            String examinationId,
            String subject,
            String language,
            String storageKey
    ) {}
}
