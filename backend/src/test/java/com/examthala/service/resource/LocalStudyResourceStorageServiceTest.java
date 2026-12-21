package com.examthala.service.resource;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.examthala.config.AppProperties;
import com.examthala.exception.BadRequestException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.env.MockEnvironment;

class LocalStudyResourceStorageServiceTest {

    @TempDir
    Path tempDir;

    @Test
    void storesReadsAndDeletesUsingOpaqueIsolatedStorageKeys() throws Exception {
        Path pdfRoot = tempDir.resolve("private-pdf-imports");
        Path resourceRoot = tempDir.resolve("study-resources");
        AppProperties props = new AppProperties(
                "ExamThala", "1.0", null,
                new AppProperties.PdfProperties(25, pdfRoot.toString(), null, null, null, null, null, null, null, null, null, null, null, null, null),
                null, null,
                new AppProperties.StudyResourceStorageProperties(25, resourceRoot.toString()),
                null
        );
        LocalStudyResourceStorageService storage = new LocalStudyResourceStorageService(props, new MockEnvironment());

        String resourceId = UUID.randomUUID().toString();
        String fileId = UUID.randomUUID().toString();
        byte[] content = "%PDF-1.4\nstudy-notes".getBytes(StandardCharsets.US_ASCII);

        String key = storage.store(resourceId, fileId, content);
        assertThat(key).matches("^resources/[0-9]{4}/[0-9]{2}/" + resourceId + "/" + fileId + "\\.pdf$");
        assertThat(storage.exists(key)).isTrue();

        try (InputStream in = storage.openStream(key)) {
            assertThat(in.readAllBytes()).isEqualTo(content);
        }

        assertThat(storage.deleteIfExists(key)).isTrue();
        assertThat(storage.exists(key)).isFalse();
    }

    @Test
    void rejectsPathTraversalAndOverlappingPdfImportRoot() {
        Path sharedRoot = tempDir.resolve("shared-root");
        AppProperties overlappingProps = new AppProperties(
                "ExamThala", "1.0", null,
                new AppProperties.PdfProperties(25, sharedRoot.toString(), null, null, null, null, null, null, null, null, null, null, null, null, null),
                null, null,
                new AppProperties.StudyResourceStorageProperties(25, sharedRoot.resolve("resources").toString()),
                null
        );
        LocalStudyResourceStorageService overlappingStorage =
                new LocalStudyResourceStorageService(overlappingProps, new MockEnvironment());

        assertThatThrownBy(() -> overlappingStorage.store(
                UUID.randomUUID().toString(), UUID.randomUUID().toString(), "data".getBytes(StandardCharsets.UTF_8)))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("isolated");

        assertThatThrownBy(() -> overlappingStorage.openStream("../../etc/passwd"))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void failsClosedInProductionWhenBaseDirNotConfigured() {
        AppProperties props = new AppProperties(
                "ExamThala", "1.0", null, null, null, null,
                new AppProperties.StudyResourceStorageProperties(25, " "),
                null
        );
        MockEnvironment env = new MockEnvironment();
        env.setActiveProfiles("prod");
        LocalStudyResourceStorageService storage = new LocalStudyResourceStorageService(props, env);

        assertThatThrownBy(() -> storage.store(
                UUID.randomUUID().toString(), UUID.randomUUID().toString(), "data".getBytes(StandardCharsets.UTF_8)))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("production");
    }
}
