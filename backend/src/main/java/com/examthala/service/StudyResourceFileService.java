package com.examthala.service;

import com.examthala.config.AppProperties;
import com.examthala.dto.platform.StudyResourceFileResponse;
import com.examthala.entity.EditorialStatus;
import com.examthala.entity.StudyResource;
import com.examthala.entity.StudyResourceFile;
import com.examthala.exception.BadRequestException;
import com.examthala.exception.ResourceNotFoundException;
import com.examthala.repository.StudyResourceFileRepository;
import com.examthala.repository.StudyResourceRepository;
import com.examthala.security.AuthenticatedUser;
import com.examthala.service.pdf.PdfUploadValidator;
import com.examthala.service.resource.StudyResourceStorageService;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.encryption.InvalidPasswordException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

/**
 * Manages validated study resource file uploads, metadata, authorized admin downloads,
 * and strictly published-only public downloads using isolated storage.
 */
@Service
public class StudyResourceFileService {

    private static final byte[] PDF_MAGIC = "%PDF-".getBytes(StandardCharsets.US_ASCII);
    private static final int SIGNATURE_SCAN_WINDOW = 1024;
    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "application/pdf", "application/x-pdf", "application/octet-stream"
    );
    private static final HexFormat HEX = HexFormat.of();
    private static final String PUBLISHED = EditorialStatus.PUBLISHED.getValue();

    private final StudyResourceRepository studyResourceRepository;
    private final StudyResourceFileRepository fileRepository;
    private final StudyResourceStorageService storageService;
    private final PdfUploadValidator filenameValidator;
    private final AppProperties appProperties;
    private final AuditLogService auditLogService;

    public StudyResourceFileService(
            StudyResourceRepository studyResourceRepository,
            StudyResourceFileRepository fileRepository,
            StudyResourceStorageService storageService,
            PdfUploadValidator filenameValidator,
            AppProperties appProperties,
            AuditLogService auditLogService
    ) {
        this.studyResourceRepository = studyResourceRepository;
        this.fileRepository = fileRepository;
        this.storageService = storageService;
        this.filenameValidator = filenameValidator;
        this.appProperties = appProperties;
        this.auditLogService = auditLogService;
    }

    @Transactional
    public StudyResourceFileResponse uploadFile(
            String studyResourceId,
            MultipartFile file,
            AuthenticatedUser actor
    ) {
        StudyResource resource = studyResourceRepository.findById(studyResourceId)
                .orElseThrow(() -> new ResourceNotFoundException("Study resource not found: " + studyResourceId));

        ValidatedResourcePdf validated = validateResourcePdf(file);

        // Remove any previous file metadata/binary cleanly before persisting replacement
        String previousStorageKey = fileRepository.findByStudyResourceId(studyResourceId)
                .map(StudyResourceFile::getStorageKey)
                .orElse(null);

        fileRepository.findByStudyResourceId(studyResourceId).ifPresent(existing -> {
            fileRepository.delete(existing);
            fileRepository.flush();
        });

        String fileId = UUID.randomUUID().toString();
        String newStorageKey = storageService.store(studyResourceId, fileId, validated.bytes());

        try {
            StudyResourceFile entity = new StudyResourceFile();
            entity.setId(fileId);
            entity.setStudyResource(resource);
            entity.setOriginalFileName(validated.originalFileName());
            entity.setSanitizedFileName(validated.sanitizedFileName());
            entity.setContentType("application/pdf");
            entity.setFileSizeBytes(validated.bytes().length);
            entity.setSha256Checksum(validated.sha256());
            entity.setPageCount(validated.pageCount());
            entity.setStorageKey(newStorageKey);
            entity.setUploadedByUserId(actor != null ? actor.getId() : null);

            StudyResourceFile saved = fileRepository.saveAndFlush(entity);

            if (resource.getPageCount() == null || resource.getPageCount() <= 0) {
                resource.setPageCount(validated.pageCount());
                studyResourceRepository.save(resource);
            }

            if (previousStorageKey != null) {
                storageService.deleteIfExists(previousStorageKey);
            }

            auditLogService.recordForActor(
                    actor,
                    "STUDY_RESOURCE_FILE_UPLOADED",
                    "study_resource",
                    resource.getId(),
                    resource.getTitle(),
                    "Uploaded verified PDF '" + saved.getSanitizedFileName()
                            + "' (" + saved.getPageCount() + " pages, " + saved.getFileSizeBytes() + " bytes)."
            );
            return toResponse(saved);
        } catch (RuntimeException ex) {
            storageService.deleteIfExists(newStorageKey);
            throw ex;
        }
    }

    @Transactional(readOnly = true)
    public StudyResourceFileResponse getAdminFileMetadata(String studyResourceId) {
        StudyResourceFile file = fileRepository.findByStudyResourceId(studyResourceId)
                .orElseThrow(() -> new ResourceNotFoundException("No file attached to study resource: " + studyResourceId));
        return toResponse(file);
    }

    @Transactional(readOnly = true)
    public StudyResourceFileResponse getPublicFileMetadataBySlug(String slug) {
        StudyResourceFile file = findPublishedResourceFileBySlug(slug);
        return toResponse(file);
    }

    @Transactional(readOnly = true)
    public FileDownloadPayload openAdminDownload(String studyResourceId) {
        StudyResourceFile file = fileRepository.findByStudyResourceId(studyResourceId)
                .orElseThrow(() -> new ResourceNotFoundException("No file attached to study resource: " + studyResourceId));
        return openStreamFor(file);
    }

    @Transactional(readOnly = true)
    public FileDownloadPayload openPublicDownloadBySlug(String slug) {
        StudyResourceFile file = findPublishedResourceFileBySlug(slug);
        return openStreamFor(file);
    }

    @Transactional
    public void deleteFile(String studyResourceId, AuthenticatedUser actor) {
        StudyResource resource = studyResourceRepository.findById(studyResourceId)
                .orElseThrow(() -> new ResourceNotFoundException("Study resource not found: " + studyResourceId));
        StudyResourceFile existing = fileRepository.findByStudyResourceId(studyResourceId)
                .orElseThrow(() -> new ResourceNotFoundException("No file attached to study resource: " + studyResourceId));
        String storageKey = existing.getStorageKey();
        String fileName = existing.getSanitizedFileName();

        fileRepository.delete(existing);
        fileRepository.flush();
        storageService.deleteIfExists(storageKey);

        auditLogService.recordForActor(
                actor,
                "STUDY_RESOURCE_FILE_DELETED",
                "study_resource",
                resource.getId(),
                resource.getTitle(),
                "Removed attached study resource file '" + fileName + "'."
        );
    }

    private StudyResourceFile findPublishedResourceFileBySlug(String slug) {
        StudyResourceFile file = fileRepository.findByStudyResourceSlug(slug)
                .orElseThrow(() -> new ResourceNotFoundException("Study resource file not found."));
        StudyResource resource = file.getStudyResource();
        boolean resourcePublished = resource != null && PUBLISHED.equals(resource.getEditorialStatus());
        boolean examPublished = resource != null
                && resource.getExamination() != null
                && PUBLISHED.equals(resource.getExamination().getEditorialStatus());
        boolean catPublished = resource != null
                && resource.getCategory() != null
                && PUBLISHED.equals(resource.getCategory().getEditorialStatus());

        if (!resourcePublished || !examPublished || !catPublished) {
            throw new ResourceNotFoundException("Study resource file not found.");
        }
        return file;
    }

    private FileDownloadPayload openStreamFor(StudyResourceFile file) {
        if (!storageService.exists(file.getStorageKey())) {
            throw new ResourceNotFoundException("Stored study resource file is no longer available.");
        }
        return new FileDownloadPayload(
                file.getSanitizedFileName(),
                file.getContentType(),
                file.getFileSizeBytes(),
                storageService.openStream(file.getStorageKey())
        );
    }

    private ValidatedResourcePdf validateResourcePdf(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("A non-empty PDF file is required.");
        }
        String rawName = file.getOriginalFilename();
        if (rawName == null || rawName.isBlank()) {
            throw new BadRequestException("Uploaded file must have a valid filename.");
        }
        String sanitized = filenameValidator.sanitizeFileName(rawName);
        if (!sanitized.toLowerCase(Locale.ROOT).endsWith(".pdf")) {
            throw new BadRequestException("Only .pdf study resource files are supported.");
        }
        String contentType = file.getContentType() != null
                ? file.getContentType().trim().toLowerCase(Locale.ROOT)
                : "application/pdf";
        if (!ALLOWED_CONTENT_TYPES.contains(contentType)) {
            throw new BadRequestException("Unsupported file content type. Upload an application/pdf file.");
        }

        int maxMb = appProperties.studyResources() != null
                ? appProperties.studyResources().effectiveMaxSizeMb()
                : 25;
        long maxBytes = maxMb * 1024L * 1024L;
        if (file.getSize() > maxBytes) {
            throw new BadRequestException("Study resource PDF exceeds the maximum allowed size of " + maxMb + " MB.");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new BadRequestException("Unable to read uploaded study resource file.");
        }
        if (bytes.length == 0 || bytes.length > maxBytes || !containsPdfMagicHeader(bytes)) {
            throw new BadRequestException("Invalid PDF signature or empty file.");
        }

        int pageCount;
        try (PDDocument doc = Loader.loadPDF(bytes)) {
            if (doc.isEncrypted()) {
                throw new BadRequestException("Encrypted or password-protected PDFs are not allowed for study resources.");
            }
            pageCount = doc.getNumberOfPages();
        } catch (InvalidPasswordException ex) {
            throw new BadRequestException("Encrypted or password-protected PDFs are not allowed for study resources.");
        } catch (IOException ex) {
            throw new BadRequestException("Uploaded study resource PDF is corrupted or cannot be parsed.");
        }
        if (pageCount <= 0) {
            throw new BadRequestException("Uploaded study resource PDF contains zero pages.");
        }

        String truncatedRaw = rawName.length() > 255 ? rawName.substring(rawName.length() - 255) : rawName;
        return new ValidatedResourcePdf(truncatedRaw, sanitized, pageCount, sha256Hex(bytes), bytes);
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
            return HEX.formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 algorithm unavailable.", ex);
        }
    }

    private StudyResourceFileResponse toResponse(StudyResourceFile f) {
        return new StudyResourceFileResponse(
                f.getId(),
                f.getStudyResource() != null ? f.getStudyResource().getId() : null,
                f.getSanitizedFileName(),
                f.getContentType(),
                f.getFileSizeBytes(),
                f.getSha256Checksum(),
                f.getPageCount(),
                f.getCreatedAt()
        );
    }

    private record ValidatedResourcePdf(
            String originalFileName,
            String sanitizedFileName,
            int pageCount,
            String sha256,
            byte[] bytes
    ) {}

    public record FileDownloadPayload(
            String fileName,
            String contentType,
            long contentLength,
            InputStream stream
    ) {}
}
