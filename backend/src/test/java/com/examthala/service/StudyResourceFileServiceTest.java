package com.examthala.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.examthala.config.AppProperties;
import com.examthala.dto.platform.StudyResourceFileResponse;
import com.examthala.entity.Category;
import com.examthala.entity.Examination;
import com.examthala.entity.StudyResource;
import com.examthala.entity.StudyResourceFile;
import com.examthala.exception.BadRequestException;
import com.examthala.exception.ResourceNotFoundException;
import com.examthala.repository.StudyResourceFileRepository;
import com.examthala.repository.StudyResourceRepository;
import com.examthala.security.AuthenticatedUser;
import com.examthala.service.pdf.PdfUploadValidator;
import com.examthala.service.resource.StudyResourceStorageService;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.encryption.AccessPermission;
import org.apache.pdfbox.pdmodel.encryption.StandardProtectionPolicy;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

class StudyResourceFileServiceTest {

    private StudyResourceRepository studyResourceRepository;
    private StudyResourceFileRepository fileRepository;
    private StudyResourceStorageService storageService;
    private PdfUploadValidator filenameValidator;
    private AuditLogService auditLogService;
    private StudyResourceFileService service;
    private AuthenticatedUser editor;

    @BeforeEach
    void setUp() {
        studyResourceRepository = mock(StudyResourceRepository.class);
        fileRepository = mock(StudyResourceFileRepository.class);
        storageService = mock(StudyResourceStorageService.class);
        filenameValidator = mock(PdfUploadValidator.class);
        auditLogService = mock(AuditLogService.class);
        AppProperties props = new AppProperties(
                "ExamThala", "1.0", null, null, null, null,
                new AppProperties.StudyResourceStorageProperties(5, "/tmp/unused-resources"),
                null
        );
        service = new StudyResourceFileService(
                studyResourceRepository, fileRepository, storageService, filenameValidator, props, auditLogService
        );
        editor = new AuthenticatedUser(
                "u-ed", "ed@examthala.example", "Editor", 0,
                "CONTENT_EDITOR", "Content Editor", List.of("CONTENT_EDITOR"), List.of("study_resources:write")
        );
    }

    @Test
    void uploadsValidPdfAndUpdatesMissingPageCount() throws Exception {
        String resourceId = UUID.randomUUID().toString();
        StudyResource resource = buildResourceChain(resourceId, "published", "published", "published");
        resource.setPageCount(0);

        byte[] pdfBytes = createSimplePdf(false);
        MockMultipartFile multipart = new MockMultipartFile(
                "file", "TNPSC Notes.pdf", "application/pdf", pdfBytes
        );

        when(studyResourceRepository.findById(resourceId)).thenReturn(Optional.of(resource));
        when(fileRepository.findByStudyResourceId(resourceId)).thenReturn(Optional.empty());
        when(filenameValidator.sanitizeFileName("TNPSC Notes.pdf")).thenReturn("TNPSC_Notes.pdf");
        when(storageService.store(anyString(), anyString(), any(byte[].class)))
                .thenReturn("resources/2026/01/" + resourceId + "/" + UUID.randomUUID() + ".pdf");
        when(fileRepository.saveAndFlush(any(StudyResourceFile.class))).thenAnswer(inv -> {
            StudyResourceFile f = inv.getArgument(0);
            f.setCreatedAt(Instant.now());
            return f;
        });

        StudyResourceFileResponse response = service.uploadFile(resourceId, multipart, editor);
        assertThat(response.fileName()).isEqualTo("TNPSC_Notes.pdf");
        assertThat(response.pageCount()).isEqualTo(1);
        assertThat(response.sha256Checksum()).hasSize(64);
        assertThat(resource.getPageCount()).isEqualTo(1);
    }

    @Test
    void rejectsNonPdfAndEncryptedPdfUploads() throws Exception {
        String resourceId = UUID.randomUUID().toString();
        when(studyResourceRepository.findById(resourceId))
                .thenReturn(Optional.of(buildResourceChain(resourceId, "draft", "published", "published")));

        MockMultipartFile fakePdf = new MockMultipartFile(
                "file", "fake.pdf", "application/pdf", "not a real pdf".getBytes(StandardCharsets.UTF_8)
        );
        when(filenameValidator.sanitizeFileName("fake.pdf")).thenReturn("fake.pdf");
        assertThatThrownBy(() -> service.uploadFile(resourceId, fakePdf, editor))
                .isInstanceOf(BadRequestException.class);

        byte[] encryptedBytes = createSimplePdf(true);
        MockMultipartFile encrypted = new MockMultipartFile(
                "file", "locked.pdf", "application/pdf", encryptedBytes
        );
        when(filenameValidator.sanitizeFileName("locked.pdf")).thenReturn("locked.pdf");
        assertThatThrownBy(() -> service.uploadFile(resourceId, encrypted, editor))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Encrypted");
    }

    @Test
    void enforcesPublishedParentChainOnPublicDownload() {
        StudyResource draftExamResource = buildResourceChain("res-1", "published", "draft", "published");
        StudyResourceFile draftFile = new StudyResourceFile();
        draftFile.setId("file-1");
        draftFile.setStudyResource(draftExamResource);
        draftFile.setSanitizedFileName("notes.pdf");
        draftFile.setContentType("application/pdf");
        draftFile.setFileSizeBytes(100);
        draftFile.setStorageKey("resources/2026/01/a/b.pdf");
        when(fileRepository.findByStudyResourceSlug("draft-parent")).thenReturn(Optional.of(draftFile));

        assertThatThrownBy(() -> service.openPublicDownloadBySlug("draft-parent"))
                .isInstanceOf(ResourceNotFoundException.class);

        StudyResource publishedResource = buildResourceChain("res-2", "published", "published", "published");
        StudyResourceFile pubFile = new StudyResourceFile();
        pubFile.setId("file-2");
        pubFile.setStudyResource(publishedResource);
        pubFile.setSanitizedFileName("published-notes.pdf");
        pubFile.setContentType("application/pdf");
        pubFile.setFileSizeBytes(5);
        pubFile.setStorageKey("resources/2026/01/c/d.pdf");
        when(fileRepository.findByStudyResourceSlug("pub-notes")).thenReturn(Optional.of(pubFile));
        when(storageService.exists(pubFile.getStorageKey())).thenReturn(true);
        when(storageService.openStream(pubFile.getStorageKey()))
                .thenReturn(new ByteArrayInputStream(new byte[]{1, 2, 3, 4, 5}));

        var payload = service.openPublicDownloadBySlug("pub-notes");
        assertThat(payload.fileName()).isEqualTo("published-notes.pdf");
        assertThat(payload.contentLength()).isEqualTo(5);
    }

    private StudyResource buildResourceChain(String id, String resStatus, String examStatus, String catStatus) {
        Category cat = new Category();
        cat.setEditorialStatus(catStatus);
        Examination exam = new Examination();
        exam.setEditorialStatus(examStatus);
        StudyResource resource = new StudyResource();
        resource.setId(id);
        resource.setTitle("Polity Notes");
        resource.setEditorialStatus(resStatus);
        resource.setExamination(exam);
        resource.setCategory(cat);
        return resource;
    }

    private byte[] createSimplePdf(boolean encrypted) throws Exception {
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            doc.addPage(new PDPage());
            if (encrypted) {
                StandardProtectionPolicy policy = new StandardProtectionPolicy("owner", "user", new AccessPermission());
                policy.setEncryptionKeyLength(128);
                doc.protect(policy);
            }
            doc.save(out);
            return out.toByteArray();
        }
    }
}
