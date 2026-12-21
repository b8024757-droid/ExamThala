package com.examthala;

import static org.assertj.core.api.Assertions.assertThat;

import com.examthala.dto.pdf.FinalizePdfImportRequest;
import com.examthala.dto.pdf.UpdateExtractedQuestionRequest;
import com.examthala.entity.Category;
import com.examthala.entity.Examination;
import com.examthala.entity.PdfImportExtractedOption;
import com.examthala.entity.PdfImportExtractedQuestion;
import com.examthala.entity.PdfImportJob;
import com.examthala.entity.RecruitingBody;
import com.examthala.repository.CategoryRepository;
import com.examthala.repository.ExaminationRepository;
import com.examthala.repository.PdfImportExtractedQuestionRepository;
import com.examthala.repository.PdfImportJobRepository;
import com.examthala.repository.QuestionRepository;
import com.examthala.repository.RecruitingBodyRepository;
import com.examthala.service.PdfImportJobService;
import com.examthala.service.pdf.PdfStorageService;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.util.UUID;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

/**
 * Conditional integration test requiring a live MySQL 8.0+ database
 * with Flyway V1–V8 migrations applied.
 *
 * Execute locally with:
 *   RUN_MYSQL_INTEGRATION_TESTS=true ./mvnw test -Dtest=MySqlPhase5IntegrationTest
 */
@SpringBootTest
@ActiveProfiles("dev")
@Transactional
@EnabledIfEnvironmentVariable(named = "RUN_MYSQL_INTEGRATION_TESTS", matches = "true")
class MySqlPhase5IntegrationTest {

    @Autowired private CategoryRepository categoryRepository;
    @Autowired private RecruitingBodyRepository recruitingBodyRepository;
    @Autowired private ExaminationRepository examinationRepository;
    @Autowired private PdfImportJobRepository jobRepository;
    @Autowired private PdfImportExtractedQuestionRepository extractedRepository;
    @Autowired private QuestionRepository questionRepository;
    @Autowired private PdfImportJobService pdfImportJobService;
    @Autowired private PdfStorageService pdfStorageService;

    @Test
    void persistsTamilUtf8AndEnforcesIdempotentPromotionIntoQuestionBank() {
        Examination exam = createExamination(UUID.randomUUID().toString().substring(0, 8));

        String storageRefId = UUID.randomUUID().toString();
        PdfImportJob job = new PdfImportJob();
        job.setExamination(exam);
        job.setSubject("Geography");
        job.setLanguage("bilingual");
        job.setOriginalFileName("tnpsc-geo.pdf");
        job.setSanitizedFileName("tnpsc-geo.pdf");
        job.setStorageKey("2026/01/" + storageRefId + ".pdf");
        job.setFileSizeBytes(2048L);
        job.setFileSizeMb(new BigDecimal("0.01"));
        job.setSha256Checksum("0".repeat(64));
        job.setContentType("application/pdf");
        job.setTotalPages(1);
        job.setProcessedPages(1);
        job.setCopyrightAcknowledged(true);
        job.setStatus("ready_for_verification");
        job = jobRepository.saveAndFlush(job);
        String jobId = job.getId();
        assertThat(jobId).isNotBlank();
        assertThat(job.getStorageKey()).doesNotContain(jobId);

        String optAId = UUID.randomUUID().toString();
        String optBId = UUID.randomUUID().toString();
        PdfImportExtractedQuestion eq = new PdfImportExtractedQuestion();
        eq.setJob(job);
        eq.setSourcePageNumber(1);
        eq.setQuestionNumberInPaper(1);
        eq.setTextEn("Which river flows through Chennai?");
        eq.setTextTa("சென்னையின் வழியாகப் பாயும் நதி எது?");
        eq.setCorrectOptionId(null);
        eq.setSubject("Geography");
        eq.setTopic("Rivers");
        eq.setDifficulty("easy");
        eq.setVerificationStatus("missing_answer");

        PdfImportExtractedOption a = new PdfImportExtractedOption();
        a.setId(optAId);
        a.setExtractedQuestion(eq);
        a.setOptionOrder(1);
        a.setLabel("A");
        a.setTextEn("Cooum");
        a.setTextTa("கூவம்");
        eq.getOptions().add(a);

        PdfImportExtractedOption b = new PdfImportExtractedOption();
        b.setId(optBId);
        b.setExtractedQuestion(eq);
        b.setOptionOrder(2);
        b.setLabel("B");
        b.setTextEn("Ganga");
        b.setTextTa("கங்கை");
        eq.getOptions().add(b);

        eq = extractedRepository.saveAndFlush(eq);

        var verified = pdfImportJobService.updateExtractedQuestion(jobId, eq.getId(),
                new UpdateExtractedQuestionRequest(null, null, null, optAId, false,
                        null, null, null, "Cooum flows through Chennai.", "கூவம் சென்னையில் பாய்கிறது.", null, true));
        assertThat(verified.verificationStatus()).isEqualTo("verified");

        var firstFinalize = pdfImportJobService.finalizeJob(jobId,
                new FinalizePdfImportRequest(null, new BigDecimal("1.50"), BigDecimal.ZERO));
        assertThat(firstFinalize.importedCount()).isEqualTo(1);
        assertThat(firstFinalize.jobStatus()).isEqualTo("completed");

        var promoted = questionRepository.findById(firstFinalize.importedQuestionIds().get(0)).orElseThrow();
        assertThat(promoted.getTextTa()).isEqualTo("சென்னையின் வழியாகப் பாயும் நதி எது?");
        assertThat(promoted.getSource()).isEqualTo("pdf_import");
        assertThat(promoted.getPdfImportJobId()).isEqualTo(jobId);

        // Repeat finalization must be idempotent
        var secondFinalize = pdfImportJobService.finalizeJob(jobId, null);
        assertThat(secondFinalize.importedCount()).isZero();
        assertThat(secondFinalize.skippedCount()).isEqualTo(1);
    }

    @Test
    void createsImportJobWithGeneratedIdAndOpaqueStorageKey() throws IOException {
        Examination exam = createExamination(UUID.randomUUID().toString().substring(0, 8));
        byte[] pdfBytes = buildSamplePdf("1. Which river flows through Chennai?");
        MockMultipartFile file = new MockMultipartFile(
                "file", "tnpsc-sample.pdf", "application/pdf", pdfBytes);

        String storedKey = null;
        try {
            var response = pdfImportJobService.createImportJob(file, exam.getId(), "Geography", "en", true);
            assertThat(response.id()).isNotBlank();
            assertThat(UUID.fromString(response.id())).isNotNull();
            assertThat(response.status()).isEqualTo("extracting");
            assertThat(response.totalPages()).isEqualTo(1);
            assertThat(response.fileAvailable()).isTrue();

            PdfImportJob persisted = jobRepository.findById(response.id()).orElseThrow();
            storedKey = persisted.getStorageKey();
            assertThat(storedKey).isNotBlank().doesNotContain(persisted.getId());
            assertThat(pdfStorageService.exists(storedKey)).isTrue();
            assertThat(persisted.getLockVersion()).isGreaterThanOrEqualTo(0L);
        } finally {
            if (storedKey != null) {
                pdfStorageService.deleteIfExists(storedKey);
            }
        }
    }

    private Examination createExamination(String suffix) {
        Category cat = new Category();
        cat.setSlug("pdf-cat-" + suffix);
        cat.setName("PDF Category");
        cat.setTamilName("வகை");
        cat.setDescription("Integration category");
        cat.setIconName("landmark");
        cat.setDisplayOrder(1);
        cat.setEditorialStatus("published");
        cat = categoryRepository.saveAndFlush(cat);

        RecruitingBody body = new RecruitingBody();
        body.setSlug("pdf-body-" + suffix);
        body.setAcronym("PDF" + suffix.substring(0, 3).toUpperCase());
        body.setName("PDF Body");
        body.setTamilName("தேர்வாணையம்");
        body.setJurisdiction("state");
        body.setStateName("Tamil Nadu");
        body.setOfficialPortalUrl("https://www.tnpsc.gov.in");
        body.setEditorialStatus("published");
        body = recruitingBodyRepository.saveAndFlush(body);

        Examination exam = new Examination();
        exam.setSlug("pdf-exam-" + suffix);
        exam.setTitle("PDF Exam");
        exam.setTamilTitle("மாதிரித் தேர்வு");
        exam.setShortCode("PDF");
        exam.setCategory(cat);
        exam.setRecruitingBody(body);
        exam.setLevel("graduate");
        exam.setSummary("Summary");
        exam.setEligibilitySummary("Degree");
        exam.setAgeLimitSummary("18-32");
        exam.setRecruitmentStatus("upcoming");
        exam.setEditorialStatus("published");
        exam.setOfficialWebsiteUrl("https://www.tnpsc.gov.in");
        return examinationRepository.saveAndFlush(exam);
    }

    private byte[] buildSamplePdf(String text) throws IOException {
        try (PDDocument doc = new PDDocument();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDPage page = new PDPage();
            doc.addPage(page);
            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                cs.beginText();
                cs.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 12);
                cs.newLineAtOffset(50, 700);
                cs.showText(text);
                cs.endText();
            }
            doc.save(out);
            return out.toByteArray();
        }
    }
}
