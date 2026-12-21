package com.examthala.service.pdf;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.examthala.config.AppProperties;
import com.examthala.exception.BadRequestException;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.encryption.AccessPermission;
import org.apache.pdfbox.pdmodel.encryption.StandardProtectionPolicy;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

class PdfUploadValidatorTest {

    private PdfUploadValidator createValidator(int maxSizeMb, int maxPages) {
        AppProperties props = new AppProperties(
                "ExamThala",
                "0.1.0",
                new AppProperties.CorsProperties("", "", "", "", false, 3600),
                new AppProperties.PdfProperties(
                        maxSizeMb, "", maxPages, 30, 2, 20, 300,
                        true, "tesseract", 200, 30, 25, "eng+tam", 40, 10
                )
        );
        return new PdfUploadValidator(props);
    }

    private byte[] buildPdf(int pages, String lineText, boolean encrypt) throws IOException {
        try (PDDocument doc = new PDDocument();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDType1Font font = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
            for (int i = 1; i <= pages; i++) {
                PDPage page = new PDPage();
                doc.addPage(page);
                if (lineText != null && !lineText.isBlank()) {
                    try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                        cs.beginText();
                        cs.setFont(font, 12);
                        cs.newLineAtOffset(50, 700);
                        cs.showText(lineText + " (Page " + i + ")");
                        cs.endText();
                    }
                }
            }
            if (encrypt) {
                AccessPermission ap = new AccessPermission();
                StandardProtectionPolicy spp = new StandardProtectionPolicy("owner-pw", "user-pw", ap);
                spp.setEncryptionKeyLength(128);
                doc.protect(spp);
            }
            doc.save(out);
            return out.toByteArray();
        }
    }

    @Test
    void acceptsValidUnencryptedPdfAndComputesChecksum() throws IOException {
        PdfUploadValidator validator = createValidator(25, 10);
        byte[] bytes = buildPdf(2, "1. What is the capital of Tamil Nadu?", false);
        MockMultipartFile file = new MockMultipartFile(
                "file", "TNPSC_Group4_2025.pdf", "application/pdf", bytes);

        PdfUploadValidator.ValidatedPdf result = validator.validate(file);

        assertThat(result.sanitizedFileName()).isEqualTo("TNPSC_Group4_2025.pdf");
        assertThat(result.contentType()).isEqualTo("application/pdf");
        assertThat(result.totalPages()).isEqualTo(2);
        assertThat(result.fileSizeBytes()).isEqualTo(bytes.length);
        assertThat(result.sha256Checksum()).hasSize(64);
    }

    @Test
    void rejectsNonPdfExtensionAndUnsafeMimeType() throws IOException {
        PdfUploadValidator validator = createValidator(25, 10);
        byte[] bytes = buildPdf(1, "Valid PDF bytes", false);

        MockMultipartFile wrongExt = new MockMultipartFile("file", "paper.docx", "application/pdf", bytes);
        assertThatThrownBy(() -> validator.validate(wrongExt))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining(".pdf");

        MockMultipartFile wrongMime = new MockMultipartFile("file", "paper.pdf", "text/html", bytes);
        assertThatThrownBy(() -> validator.validate(wrongMime))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("content type");
    }

    @Test
    void rejectsSpoofedSignatureAndCorruptedPdfContent() {
        PdfUploadValidator validator = createValidator(25, 10);

        MockMultipartFile fakeText = new MockMultipartFile(
                "file", "fake.pdf", "application/pdf", "not actually a pdf file".getBytes(StandardCharsets.UTF_8));
        assertThatThrownBy(() -> validator.validate(fakeText))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("signature");

        MockMultipartFile corrupted = new MockMultipartFile(
                "file", "broken.pdf", "application/pdf", "%PDF-1.7\n%%CORRUPT_BODY".getBytes(StandardCharsets.US_ASCII));
        assertThatThrownBy(() -> validator.validate(corrupted))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("corrupted");
    }

    @Test
    void rejectsEncryptedPdf() throws IOException {
        PdfUploadValidator validator = createValidator(25, 10);
        byte[] encrypted = buildPdf(1, "Secret exam paper", true);
        MockMultipartFile file = new MockMultipartFile("file", "locked.pdf", "application/pdf", encrypted);

        assertThatThrownBy(() -> validator.validate(file))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Encrypted");
    }

    @Test
    void rejectsPdfExceedingMaxPagesLimit() throws IOException {
        PdfUploadValidator validator = createValidator(25, 2);
        byte[] threePages = buildPdf(3, "Sample text", false);
        MockMultipartFile file = new MockMultipartFile("file", "long.pdf", "application/pdf", threePages);

        assertThatThrownBy(() -> validator.validate(file))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("exceeding");
    }

    @Test
    void sanitizesPathTraversalCharactersFromFileName() {
        PdfUploadValidator validator = createValidator(25, 10);
        assertThat(validator.sanitizeFileName("../../etc/passwd.pdf")).isEqualTo("passwd.pdf");
        assertThat(validator.sanitizeFileName("C:\\temp\\..\\evil:paper?.pdf")).isEqualTo("evil_paper_.pdf");
    }
}
