package com.examthala.service.pdf;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.examthala.config.AppProperties;
import com.examthala.entity.Examination;
import com.examthala.entity.PdfImportExtractedQuestion;
import com.examthala.entity.PdfImportJob;
import com.examthala.entity.PdfImportJobOcrPage;
import com.examthala.repository.PdfImportExtractedQuestionRepository;
import com.examthala.repository.PdfImportJobOcrPageRepository;
import com.examthala.repository.PdfImportJobRepository;
import com.examthala.repository.QuestionRepository;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;
import org.springframework.transaction.support.TransactionTemplate;

class PdfExtractionWorkerTest {

    private byte[] createPdf(List<String> lines) throws IOException {
        try (PDDocument doc = new PDDocument();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDPage page = new PDPage();
            doc.addPage(page);
            if (!lines.isEmpty()) {
                PDType1Font font = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
                try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                    cs.beginText();
                    cs.setFont(font, 11);
                    cs.setLeading(14.5f);
                    cs.newLineAtOffset(40, 720);
                    for (String line : lines) {
                        cs.showText(line);
                        cs.newLine();
                    }
                    cs.endText();
                }
            }
            doc.save(out);
            return out.toByteArray();
        }
    }

    private TransactionTemplate txTemplate() {
        PlatformTransactionManager txm = mock(PlatformTransactionManager.class);
        when(txm.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
        return new TransactionTemplate(txm);
    }

    private AppProperties defaultProps() {
        return new AppProperties(
                "ExamThala", "0.1.0",
                new AppProperties.CorsProperties("", "", "", "", false, 3600),
                new AppProperties.PdfProperties(
                        25, "", 100, 30, 2, 20, 300,
                        true, "tesseract", 200, 30, 25, "eng+tam", 40, 10
                )
        );
    }

    private PdfImportJob newJob(String id, String storageKey) {
        Examination exam = new Examination();
        exam.setId("exam-1");
        PdfImportJob job = new PdfImportJob();
        job.setId(id);
        job.setExamination(exam);
        job.setSubject("Polity");
        job.setLanguage("en");
        job.setStorageKey(storageKey);
        job.setStatus("extracting");
        job.setTotalPages(1);
        return job;
    }

    @Test
    void extractsDigitalPdfWithNullCorrectAnswersAndReadyForVerification() throws IOException {
        PdfImportJobRepository jobRepo = mock(PdfImportJobRepository.class);
        PdfImportJobOcrPageRepository ocrRepo = mock(PdfImportJobOcrPageRepository.class);
        PdfImportExtractedQuestionRepository extRepo = mock(PdfImportExtractedQuestionRepository.class);
        QuestionRepository qRepo = mock(QuestionRepository.class);
        PdfStorageService storage = mock(PdfStorageService.class);
        OcrProvider ocr = mock(OcrProvider.class);

        byte[] pdfBytes = createPdf(List.of(
                "1. What is the supreme law of India?",
                "(A) Constitution of India",
                "(B) Penal Code",
                "(C) Civil Code",
                "(D) Municipal Act"
        ));

        PdfImportJob job = newJob("job-1", "2026/01/job-1.pdf");
        when(jobRepo.findByIdForUpdate("job-1")).thenReturn(Optional.of(job));
        when(jobRepo.isCancelRequested("job-1")).thenReturn(Optional.of(false));
        when(storage.openStream("2026/01/job-1.pdf")).thenReturn(new ByteArrayInputStream(pdfBytes));
        when(ocr.checkAvailability("en")).thenReturn(OcrProvider.OcrAvailability.unavailable("not installed"));
        when(qRepo.findByExaminationIdAndArchivedFalse("exam-1")).thenReturn(List.of());

        PdfExtractionWorker worker = new PdfExtractionWorker(
                jobRepo, ocrRepo, extRepo, qRepo, storage, ocr,
                new PdfQuestionTextParser(), new QuestionDuplicateDetector(), defaultProps(), txTemplate()
        );

        worker.processJob("job-1");

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<PdfImportExtractedQuestion>> captor = ArgumentCaptor.forClass(List.class);
        verify(extRepo).saveAllAndFlush(captor.capture());

        assertThat(captor.getValue()).hasSize(1);
        PdfImportExtractedQuestion extracted = captor.getValue().get(0);
        assertThat(extracted.getCorrectOptionId()).isNull();
        assertThat(extracted.getVerificationStatus()).isEqualTo("missing_answer");
        assertThat(extracted.getOptions()).hasSize(4);
        assertThat(job.getStatus()).isEqualTo("ready_for_verification");
        assertThat(job.getProcessedPages()).isEqualTo(1);
    }

    @Test
    void reportsHonestOcrUnavailableMessageForScannedBlankPdf() throws IOException {
        PdfImportJobRepository jobRepo = mock(PdfImportJobRepository.class);
        PdfImportJobOcrPageRepository ocrRepo = mock(PdfImportJobOcrPageRepository.class);
        PdfImportExtractedQuestionRepository extRepo = mock(PdfImportExtractedQuestionRepository.class);
        QuestionRepository qRepo = mock(QuestionRepository.class);
        PdfStorageService storage = mock(PdfStorageService.class);
        OcrProvider ocr = mock(OcrProvider.class);

        byte[] blankPdf = createPdf(List.of());
        PdfImportJob job = newJob("job-2", "2026/01/job-2.pdf");
        when(jobRepo.findById("job-2")).thenReturn(Optional.of(job));
        when(jobRepo.findByIdForUpdate("job-2")).thenReturn(Optional.of(job));
        when(jobRepo.isCancelRequested("job-2")).thenReturn(Optional.of(false));
        when(storage.openStream("2026/01/job-2.pdf")).thenReturn(new ByteArrayInputStream(blankPdf));
        when(ocr.checkAvailability("en")).thenReturn(OcrProvider.OcrAvailability.unavailable("tesseract binary not found"));

        PdfExtractionWorker worker = new PdfExtractionWorker(
                jobRepo, ocrRepo, extRepo, qRepo, storage, ocr,
                new PdfQuestionTextParser(), new QuestionDuplicateDetector(), defaultProps(), txTemplate()
        );

        worker.processJob("job-2");

        ArgumentCaptor<PdfImportJobOcrPage> ocrCaptor = ArgumentCaptor.forClass(PdfImportJobOcrPage.class);
        verify(ocrRepo).save(ocrCaptor.capture());
        assertThat(ocrCaptor.getValue().getOcrStatus()).isEqualTo("unavailable");
        assertThat(job.getStatus()).isEqualTo("failed");
        assertThat(job.getErrorMessage()).contains("Tesseract OCR is unavailable");
    }

    @Test
    void stopsCooperativelyWhenCancelRequestedMidExtraction() throws IOException {
        PdfImportJobRepository jobRepo = mock(PdfImportJobRepository.class);
        PdfImportJobOcrPageRepository ocrRepo = mock(PdfImportJobOcrPageRepository.class);
        PdfImportExtractedQuestionRepository extRepo = mock(PdfImportExtractedQuestionRepository.class);
        QuestionRepository qRepo = mock(QuestionRepository.class);
        PdfStorageService storage = mock(PdfStorageService.class);
        OcrProvider ocr = mock(OcrProvider.class);

        byte[] pdfBytes = createPdf(List.of("1. Question text?", "(A) One", "(B) Two"));
        PdfImportJob job = newJob("job-3", "2026/01/job-3.pdf");
        AtomicReference<Boolean> cancelFlag = new AtomicReference<>(true);

        when(jobRepo.findByIdForUpdate("job-3")).thenReturn(Optional.of(job));
        when(jobRepo.isCancelRequested("job-3")).thenAnswer(inv -> Optional.of(cancelFlag.get()));
        when(storage.openStream("2026/01/job-3.pdf")).thenReturn(new ByteArrayInputStream(pdfBytes));
        when(ocr.checkAvailability("en")).thenReturn(OcrProvider.OcrAvailability.unavailable("n/a"));

        PdfExtractionWorker worker = new PdfExtractionWorker(
                jobRepo, ocrRepo, extRepo, qRepo, storage, ocr,
                new PdfQuestionTextParser(), new QuestionDuplicateDetector(), defaultProps(), txTemplate()
        );

        worker.processJob("job-3");

        assertThat(job.getStatus()).isEqualTo("cancelled");
    }
}
