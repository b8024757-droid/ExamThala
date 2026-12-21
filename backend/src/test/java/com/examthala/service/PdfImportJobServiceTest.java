package com.examthala.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.examthala.dto.cbt.AnswerOptionDto;
import com.examthala.dto.pdf.FinalizePdfImportRequest;
import com.examthala.dto.pdf.PdfFinalizeResultResponse;
import com.examthala.dto.pdf.UpdateExtractedQuestionRequest;
import com.examthala.entity.Examination;
import com.examthala.entity.PdfImportExtractedOption;
import com.examthala.entity.PdfImportExtractedQuestion;
import com.examthala.entity.PdfImportJob;
import com.examthala.entity.Question;
import com.examthala.exception.BadRequestException;
import com.examthala.exception.ConflictException;
import com.examthala.mapper.CbtMapper;
import com.examthala.mapper.PdfImportMapper;
import com.examthala.repository.PdfImportExtractedQuestionRepository;
import com.examthala.repository.PdfImportJobOcrPageRepository;
import com.examthala.repository.PdfImportJobRepository;
import com.examthala.repository.QuestionRepository;
import com.examthala.service.pdf.PdfExtractionWorker;
import com.examthala.service.pdf.PdfStorageService;
import com.examthala.service.pdf.PdfUploadValidator;
import com.examthala.service.pdf.QuestionDuplicateDetector;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mock.web.MockMultipartFile;
import tools.jackson.databind.json.JsonMapper;

class PdfImportJobServiceTest {

    private record Fixture(
            PdfImportJobService service,
            PdfImportJobRepository jobRepo,
            PdfImportJobOcrPageRepository ocrRepo,
            PdfImportExtractedQuestionRepository extRepo,
            QuestionRepository qRepo,
            TaxonomyAndExamService examService,
            PdfUploadValidator validator,
            PdfStorageService storage,
            PdfExtractionWorker worker,
            AuditLogService audit
    ) {}

    private Fixture createFixture() {
        PdfImportJobRepository jobRepo = mock(PdfImportJobRepository.class);
        PdfImportJobOcrPageRepository ocrRepo = mock(PdfImportJobOcrPageRepository.class);
        PdfImportExtractedQuestionRepository extRepo = mock(PdfImportExtractedQuestionRepository.class);
        QuestionRepository qRepo = mock(QuestionRepository.class);
        TaxonomyAndExamService examService = mock(TaxonomyAndExamService.class);
        PdfUploadValidator validator = mock(PdfUploadValidator.class);
        PdfStorageService storage = mock(PdfStorageService.class);
        PdfExtractionWorker worker = mock(PdfExtractionWorker.class);
        ContentQueryHelper queryHelper = new ContentQueryHelper();
        AuditLogService audit = mock(AuditLogService.class);

        PdfImportJobService service = new PdfImportJobService(
                jobRepo, ocrRepo, extRepo, qRepo, examService, validator, storage, worker,
                new QuestionDuplicateDetector(), new PdfImportMapper(), new CbtMapper(JsonMapper.builder().build()), queryHelper, audit
        );
        return new Fixture(service, jobRepo, ocrRepo, extRepo, qRepo, examService, validator, storage, worker, audit);
    }

    private PdfImportJob readyJob(String id) {
        Examination exam = new Examination();
        exam.setId("exam-1");
        PdfImportJob job = new PdfImportJob();
        job.setId(id);
        job.setExamination(exam);
        job.setSubject("History");
        job.setLanguage("bilingual");
        job.setSanitizedFileName("paper.pdf");
        job.setStorageKey("2026/01/" + id + ".pdf");
        job.setStatus("ready_for_verification");
        return job;
    }

    private PdfImportExtractedQuestion extractedQuestion(PdfImportJob job, String id, int num, String optAId, String optBId) {
        PdfImportExtractedQuestion eq = new PdfImportExtractedQuestion();
        eq.setId(id);
        eq.setJob(job);
        eq.setSourcePageNumber(1);
        eq.setQuestionNumberInPaper(num);
        eq.setTextEn("Question " + num + " English stem?");
        eq.setTextTa("கேள்வி " + num + " தமிழ்?");
        eq.setSubject("History");
        eq.setTopic("Ancient India");
        eq.setDifficulty("moderate");
        eq.setVerificationStatus("missing_answer");

        PdfImportExtractedOption a = new PdfImportExtractedOption();
        a.setId(optAId);
        a.setExtractedQuestion(eq);
        a.setOptionOrder(1);
        a.setLabel("A");
        a.setTextEn("Option A");

        PdfImportExtractedOption b = new PdfImportExtractedOption();
        b.setId(optBId);
        b.setExtractedQuestion(eq);
        b.setOptionOrder(2);
        b.setLabel("B");
        b.setTextEn("Option B");

        eq.getOptions().add(a);
        eq.getOptions().add(b);
        return eq;
    }

    @Test
    void uploadRejectsMissingCopyrightAcknowledgement() {
        Fixture f = createFixture();
        MockMultipartFile file = new MockMultipartFile("file", "paper.pdf", "application/pdf", new byte[]{1, 2, 3});

        assertThatThrownBy(() -> f.service().createImportJob(file, "exam-1", "History", "en", false))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Copyright");
    }

    @Test
    void createImportJobLeavesEntityIdForHibernateUsesOpaqueStorageKeyAndDispatchesGeneratedId() {
        Fixture f = createFixture();
        Examination exam = new Examination();
        exam.setId("exam-1");
        byte[] content = "%PDF-1.7 test".getBytes();
        MockMultipartFile file = new MockMultipartFile("file", "paper.pdf", "application/pdf", content);
        PdfUploadValidator.ValidatedPdf validated = new PdfUploadValidator.ValidatedPdf(
                "paper.pdf", "paper.pdf", "application/pdf", content.length,
                new BigDecimal("0.01"), "a".repeat(64), 1, content);
        String generatedJobId = "generated-job-uuid";

        when(f.examService().findExaminationOrThrow("exam-1")).thenReturn(exam);
        when(f.validator().validate(file)).thenReturn(validated);
        when(f.storage().store(any(String.class), any(byte[].class))).thenAnswer(inv -> {
            String storageRef = inv.getArgument(0);
            assertThat(UUID.fromString(storageRef)).isNotNull();
            return "2026/12/" + storageRef + ".pdf";
        });
        when(f.jobRepo().saveAndFlush(any(PdfImportJob.class))).thenAnswer(inv -> {
            PdfImportJob job = inv.getArgument(0);
            assertThat(job.getId()).isNull();
            job.setId(generatedJobId);
            return job;
        });

        var response = f.service().createImportJob(file, "exam-1", "History", "en", true);

        ArgumentCaptor<String> storageRefCap = ArgumentCaptor.forClass(String.class);
        verify(f.storage()).store(storageRefCap.capture(), any(byte[].class));
        assertThat(response.id()).isEqualTo(generatedJobId);
        assertThat(storageRefCap.getValue()).isNotEqualTo(generatedJobId);
        verify(f.worker()).processJobAsync(generatedJobId);
    }

    @Test
    void createImportJobDeletesStoredFileWhenPersistenceFails() {
        Fixture f = createFixture();
        Examination exam = new Examination();
        exam.setId("exam-1");
        byte[] content = "%PDF-1.7 test".getBytes();
        MockMultipartFile file = new MockMultipartFile("file", "paper.pdf", "application/pdf", content);
        PdfUploadValidator.ValidatedPdf validated = new PdfUploadValidator.ValidatedPdf(
                "paper.pdf", "paper.pdf", "application/pdf", content.length,
                new BigDecimal("0.01"), "a".repeat(64), 1, content);
        String storedKey = "2026/12/11111111-1111-1111-1111-111111111111.pdf";

        when(f.examService().findExaminationOrThrow("exam-1")).thenReturn(exam);
        when(f.validator().validate(file)).thenReturn(validated);
        when(f.storage().store(any(String.class), any(byte[].class))).thenReturn(storedKey);
        when(f.jobRepo().saveAndFlush(any(PdfImportJob.class))).thenThrow(new IllegalStateException("DB failure"));

        assertThatThrownBy(() -> f.service().createImportJob(file, "exam-1", "History", "en", true))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("DB failure");
        verify(f.storage()).deleteIfExists(storedKey);
    }

    @Test
    void retryClearsPartialRowsAndRequeuesFailedJobWhenFileExists() {
        Fixture f = createFixture();
        String jobId = UUID.randomUUID().toString();
        PdfImportJob job = readyJob(jobId);
        job.setStatus("failed");
        job.setErrorMessage("OCR error");

        when(f.jobRepo().findByIdForUpdate(jobId)).thenReturn(Optional.of(job));
        when(f.storage().exists(job.getStorageKey())).thenReturn(true);
        when(f.extRepo().countByJobIdAndPromotedQuestionIdIsNotNull(jobId)).thenReturn(0L);
        when(f.jobRepo().saveAndFlush(any(PdfImportJob.class))).thenAnswer(inv -> inv.getArgument(0));

        var res = f.service().retryJob(jobId);

        verify(f.extRepo()).deleteByJobId(jobId);
        verify(f.ocrRepo()).deleteByJobId(jobId);
        verify(f.worker()).processJobAsync(jobId);
        assertThat(res.status()).isEqualTo("extracting");
        assertThat(res.retryCount()).isEqualTo(1);
    }

    @Test
    void retryRefusesJobThatAlreadyPromotedQuestions() {
        Fixture f = createFixture();
        String jobId = UUID.randomUUID().toString();
        PdfImportJob job = readyJob(jobId);
        job.setStatus("failed");

        when(f.jobRepo().findByIdForUpdate(jobId)).thenReturn(Optional.of(job));
        when(f.storage().exists(job.getStorageKey())).thenReturn(true);
        when(f.extRepo().countByJobIdAndPromotedQuestionIdIsNotNull(jobId)).thenReturn(2L);

        assertThatThrownBy(() -> f.service().retryJob(jobId))
                .isInstanceOf(ConflictException.class)
                .hasMessageContaining("already imported");
    }

    @Test
    void manualVerificationRequiresMatchingOptionAndClearsWarningBeforeVerified() {
        Fixture f = createFixture();
        String jobId = UUID.randomUUID().toString();
        String optAId = UUID.randomUUID().toString();
        String optBId = UUID.randomUUID().toString();
        PdfImportJob job = readyJob(jobId);
        PdfImportExtractedQuestion eq = extractedQuestion(job, "ext-1", 1, optAId, optBId);
        eq.setExtractionWarning("OCR warning");

        when(f.jobRepo().findById(jobId)).thenReturn(Optional.of(job));
        when(f.extRepo().findByIdAndJobId("ext-1", jobId)).thenReturn(Optional.of(eq));
        when(f.qRepo().findByExaminationIdAndArchivedFalse("exam-1")).thenReturn(List.of());
        when(f.extRepo().saveAndFlush(any(PdfImportExtractedQuestion.class))).thenAnswer(inv -> inv.getArgument(0));

        // Reject invalid answer key
        assertThatThrownBy(() -> f.service().updateExtractedQuestion(jobId, "ext-1",
                new UpdateExtractedQuestionRequest(null, null, null, "nonexistent", false,
                        null, null, null, null, null, null, false)))
                .isInstanceOf(BadRequestException.class);

        // With answer key but warning still present -> needs_review
        var reviewRes = f.service().updateExtractedQuestion(jobId, "ext-1",
                new UpdateExtractedQuestionRequest(null, null,
                        List.of(new AnswerOptionDto(optAId, "A", "Option A", null),
                                new AnswerOptionDto(optBId, "B", "Option B", null)),
                        optAId, false, null, null, null, null, null, null, false));
        assertThat(reviewRes.verificationStatus()).isEqualTo("needs_review");

        // Clear warning -> verified
        var verifiedRes = f.service().updateExtractedQuestion(jobId, "ext-1",
                new UpdateExtractedQuestionRequest(null, null, null, optAId, false,
                        null, null, null, null, null, null, true));
        assertThat(verifiedRes.verificationStatus()).isEqualTo("verified");
    }

    @Test
    void finalizeIsIdempotentAndSkipsUnverifiedQuestions() {
        Fixture f = createFixture();
        String jobId = UUID.randomUUID().toString();
        String optAId = UUID.randomUUID().toString();
        String optBId = UUID.randomUUID().toString();
        PdfImportJob job = readyJob(jobId);

        PdfImportExtractedQuestion verifiedQ = extractedQuestion(job, "ext-1", 1, optAId, optBId);
        verifiedQ.setCorrectOptionId(optAId);
        verifiedQ.setVerificationStatus("verified");

        PdfImportExtractedQuestion missingAnsQ = extractedQuestion(job, "ext-2", 2,
                UUID.randomUUID().toString(), UUID.randomUUID().toString());
        missingAnsQ.setCorrectOptionId(null);
        missingAnsQ.setVerificationStatus("missing_answer");

        when(f.jobRepo().findByIdForUpdate(jobId)).thenReturn(Optional.of(job));
        when(f.extRepo().findByJobIdOrderBySourcePageNumberAscQuestionNumberInPaperAsc(jobId))
                .thenReturn(List.of(verifiedQ, missingAnsQ));
        when(f.qRepo().findByPdfImportJobId(jobId)).thenReturn(List.of());
        when(f.qRepo().saveAndFlush(any(Question.class))).thenAnswer(inv -> {
            Question q = inv.getArgument(0);
            if (q.getId() == null) {
                q.setId("bank-q-1");
            }
            return q;
        });

        PdfFinalizeResultResponse first = f.service().finalizeJob(jobId,
                new FinalizePdfImportRequest(null, new BigDecimal("2.00"), new BigDecimal("0.50")));

        assertThat(first.importedCount()).isEqualTo(1);
        assertThat(first.skippedCount()).isEqualTo(1);
        assertThat(first.importedQuestionIds()).containsExactly("bank-q-1");
        assertThat(verifiedQ.getPromotedQuestionId()).isEqualTo("bank-q-1");

        ArgumentCaptor<Question> savedCap = ArgumentCaptor.forClass(Question.class);
        verify(f.qRepo(), times(1)).saveAndFlush(savedCap.capture());
        assertThat(savedCap.getValue().getSource()).isEqualTo("pdf_import");
        assertThat(savedCap.getValue().getPdfImportJobId()).isEqualTo(jobId);
        assertThat(savedCap.getValue().getMarks()).isEqualByComparingTo("2.00");

        // Second call MUST skip both (idempotency guard)
        PdfFinalizeResultResponse second = f.service().finalizeJob(jobId, null);
        assertThat(second.importedCount()).isZero();
        assertThat(second.skippedCount()).isEqualTo(2);
        verify(f.qRepo(), times(1)).saveAndFlush(any(Question.class));
    }
}
