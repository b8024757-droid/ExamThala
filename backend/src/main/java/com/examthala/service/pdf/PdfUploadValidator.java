package com.examthala.service.pdf;

import com.examthala.config.AppProperties;
import com.examthala.exception.BadRequestException;
import java.io.IOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Set;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.encryption.InvalidPasswordException;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

/**
 * Validates uploaded PDF files for filename safety, size limits, MIME type,
 * raw %PDF- header signature, encryption, corruption, and page count via Apache PDFBox 3.x.
 */
@Component
public class PdfUploadValidator {

    private static final byte[] PDF_MAGIC = "%PDF-".getBytes(StandardCharsets.US_ASCII);
    private static final int SIGNATURE_SCAN_WINDOW = 1024;
    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "application/pdf",
            "application/x-pdf",
            "application/octet-stream"
    );
    private static final HexFormat HEX = HexFormat.of();
    private static final BigDecimal BYTES_PER_MB = BigDecimal.valueOf(1024L * 1024L);

    private final AppProperties appProperties;

    public PdfUploadValidator(AppProperties appProperties) {
        this.appProperties = appProperties;
    }

    public ValidatedPdf validate(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("A non-empty PDF file is required.");
        }

        String rawName = file.getOriginalFilename();
        if (rawName == null || rawName.isBlank()) {
            throw new BadRequestException("Uploaded PDF file must have a valid filename.");
        }
        String sanitizedName = sanitizeFileName(rawName);
        if (!sanitizedName.toLowerCase(Locale.ROOT).endsWith(".pdf")) {
            throw new BadRequestException("Only .pdf files are accepted for question extraction.");
        }

        String contentType = file.getContentType();
        String normalizedType = contentType != null ? contentType.trim().toLowerCase(Locale.ROOT) : "application/pdf";
        if (!ALLOWED_CONTENT_TYPES.contains(normalizedType)) {
            throw new BadRequestException("Unsupported file content type. Upload a valid application/pdf file.");
        }

        AppProperties.PdfProperties pdfProps = appProperties.pdf();
        int maxSizeMb = pdfProps != null ? pdfProps.effectiveMaxSizeMb() : 25;
        long maxBytes = maxSizeMb * 1024L * 1024L;
        if (file.getSize() > maxBytes) {
            throw new BadRequestException("Uploaded PDF exceeds the maximum allowed size of " + maxSizeMb + " MB.");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new BadRequestException("Unable to read uploaded PDF file content.");
        }

        if (bytes.length == 0 || bytes.length > maxBytes) {
            throw new BadRequestException("Uploaded PDF content is empty or exceeds " + maxSizeMb + " MB.");
        }
        if (!containsPdfMagicHeader(bytes)) {
            throw new BadRequestException("Invalid PDF signature. The uploaded file does not appear to be a valid PDF.");
        }

        int maxPages = pdfProps != null ? pdfProps.effectiveMaxPages() : 100;
        int pageCount;
        try (PDDocument document = Loader.loadPDF(bytes)) {
            if (document.isEncrypted()) {
                throw new BadRequestException("Encrypted or password-protected PDFs are not supported.");
            }
            pageCount = document.getNumberOfPages();
        } catch (InvalidPasswordException ex) {
            throw new BadRequestException("Encrypted or password-protected PDFs are not supported.");
        } catch (IOException ex) {
            throw new BadRequestException("Uploaded PDF is corrupted or cannot be parsed.");
        }

        if (pageCount <= 0) {
            throw new BadRequestException("Uploaded PDF contains zero pages.");
        }
        if (pageCount > maxPages) {
            throw new BadRequestException(
                    "Uploaded PDF has " + pageCount + " pages, exceeding the maximum allowed limit of " + maxPages + " pages."
            );
        }

        String sha256 = sha256Hex(bytes);
        BigDecimal sizeMb = BigDecimal.valueOf(bytes.length)
                .divide(BYTES_PER_MB, 2, RoundingMode.HALF_UP);
        if (sizeMb.compareTo(BigDecimal.ZERO) <= 0) {
            sizeMb = new BigDecimal("0.01");
        }

        return new ValidatedPdf(
                rawName.length() > 255 ? rawName.substring(rawName.length() - 255) : rawName,
                sanitizedName,
                "application/pdf",
                bytes.length,
                sizeMb,
                sha256,
                pageCount,
                bytes
        );
    }

    public String sanitizeFileName(String rawName) {
        String stripped = rawName.replace("\\", "/");
        int lastSlash = stripped.lastIndexOf('/');
        String base = lastSlash >= 0 ? stripped.substring(lastSlash + 1) : stripped;
        base = base.replaceAll("[\\p{Cntrl}<>:\"|?*]", "_").trim();
        base = base.replaceAll("\\.{2,}", ".");
        if (base.isBlank() || ".".equals(base)) {
            return "upload.pdf";
        }
        if (base.length() > 255) {
            String ext = base.toLowerCase(Locale.ROOT).endsWith(".pdf") ? ".pdf" : "";
            base = base.substring(0, 255 - ext.length()) + ext;
        }
        return base;
    }

    private boolean containsPdfMagicHeader(byte[] bytes) {
        int limit = Math.min(bytes.length - PDF_MAGIC.length, SIGNATURE_SCAN_WINDOW);
        if (limit < 0) {
            return false;
        }
        for (int i = 0; i <= limit; i++) {
            boolean match = true;
            for (int j = 0; j < PDF_MAGIC.length; j++) {
                if (bytes[i + j] != PDF_MAGIC[j]) {
                    match = false;
                    break;
                }
            }
            if (match) {
                return true;
            }
        }
        return false;
    }

    private String sha256Hex(byte[] bytes) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HEX.formatHex(md.digest(bytes));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 algorithm unavailable.", ex);
        }
    }

    public record ValidatedPdf(
            String originalFileName,
            String sanitizedFileName,
            String contentType,
            long fileSizeBytes,
            BigDecimal fileSizeMb,
            String sha256Checksum,
            int totalPages,
            byte[] content
    ) {}
}
