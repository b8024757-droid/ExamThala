package com.examthala.service.pdf;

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

class LocalFilesystemPdfStorageServiceTest {

    @TempDir
    Path tempDir;

    private LocalFilesystemPdfStorageService createService(String profile) {
        AppProperties props = new AppProperties(
                "ExamThala",
                "0.1.0",
                new AppProperties.CorsProperties("", "", "", "", false, 3600),
                new AppProperties.PdfProperties(
                        25, profile.equals("prod") ? "" : tempDir.toString(),
                        100, 30, 2, 20, 300, true, "tesseract", 200, 30, 25, "eng+tam", 40, 10
                )
        );
        MockEnvironment env = new MockEnvironment();
        env.setActiveProfiles(profile);
        return new LocalFilesystemPdfStorageService(props, env);
    }

    @Test
    void storesReadsChecksAndDeletesUsingOpaqueUuidKey() throws Exception {
        LocalFilesystemPdfStorageService service = createService("dev");
        String jobId = UUID.randomUUID().toString();
        byte[] payload = "%PDF-1.7 test-content".getBytes(StandardCharsets.US_ASCII);

        String storageKey = service.store(jobId, payload);
        assertThat(storageKey).matches("^[0-9]{4}/[0-9]{2}/" + jobId + "\\.pdf$");
        assertThat(service.exists(storageKey)).isTrue();

        try (InputStream in = service.openStream(storageKey)) {
            assertThat(in.readAllBytes()).isEqualTo(payload);
        }

        assertThat(service.deleteIfExists(storageKey)).isTrue();
        assertThat(service.exists(storageKey)).isFalse();
    }

    @Test
    void rejectsPathTraversalKeysAndInvalidJobIds() {
        LocalFilesystemPdfStorageService service = createService("dev");
        byte[] payload = "%PDF-1.7".getBytes(StandardCharsets.US_ASCII);

        assertThatThrownBy(() -> service.store("../escape", payload))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> service.openStream("../../etc/passwd"))
                .isInstanceOf(BadRequestException.class);
        assertThat(service.exists("../../etc/passwd")).isFalse();
        assertThat(service.deleteIfExists("2025/01/../../secret.pdf")).isFalse();
    }

    @Test
    void failsClosedInProductionWhenStorageDirIsBlank() {
        LocalFilesystemPdfStorageService service = createService("prod");
        byte[] payload = "%PDF-1.7".getBytes(StandardCharsets.US_ASCII);

        assertThatThrownBy(() -> service.store(UUID.randomUUID().toString(), payload))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("PDF_STORAGE_BASE_DIR");
    }
}
