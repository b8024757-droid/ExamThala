package com.examthala.service.resource;

import com.examthala.config.AppProperties;
import com.examthala.exception.BadRequestException;
import com.examthala.exception.ResourceNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardOpenOption;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.Locale;
import java.util.regex.Pattern;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Service;

/**
 * Isolated local persistent filesystem storage for verified study resource attachments.
 * Uses a distinct root directory from private PDF question-import storage and rejects
 * path traversal, symbolic links, and colliding roots.
 */
@Service
public class LocalStudyResourceStorageService implements StudyResourceStorageService {

    private static final Pattern SAFE_UUID_PATTERN = Pattern.compile("^[a-f0-9-]{36}$");
    private static final Pattern SAFE_KEY_PATTERN =
            Pattern.compile("^resources/[0-9]{4}/[0-9]{2}/[a-f0-9-]{36}/[a-f0-9-]{36}\\.pdf$");

    private final AppProperties appProperties;
    private final Environment environment;

    public LocalStudyResourceStorageService(AppProperties appProperties, Environment environment) {
        this.appProperties = appProperties;
        this.environment = environment;
    }

    @Override
    public String store(String studyResourceId, String fileId, byte[] content) {
        if (studyResourceId == null || !SAFE_UUID_PATTERN.matcher(studyResourceId.toLowerCase(Locale.ROOT)).matches()) {
            throw new BadRequestException("Invalid study resource identifier.");
        }
        if (fileId == null || !SAFE_UUID_PATTERN.matcher(fileId.toLowerCase(Locale.ROOT)).matches()) {
            throw new BadRequestException("Invalid resource file identifier.");
        }
        if (content == null || content.length == 0) {
            throw new BadRequestException("Cannot store an empty study resource file.");
        }
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        String key = String.format(
                "resources/%04d/%02d/%s/%s.pdf",
                today.getYear(),
                today.getMonthValue(),
                studyResourceId.toLowerCase(Locale.ROOT),
                fileId.toLowerCase(Locale.ROOT)
        );
        Path baseDir = resolveBaseDir();
        Path target = resolveContainedPath(baseDir, key);

        try {
            Files.createDirectories(target.getParent());
            Files.write(target, content, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
            return key;
        } catch (IOException ex) {
            throw new IllegalStateException("Unable to persist study resource file to configured storage.");
        }
    }

    @Override
    public InputStream openStream(String storageKey) {
        Path baseDir = resolveBaseDir();
        Path target = resolveContainedPath(baseDir, storageKey);
        if (!Files.exists(target, LinkOption.NOFOLLOW_LINKS) || !Files.isRegularFile(target, LinkOption.NOFOLLOW_LINKS)) {
            throw new ResourceNotFoundException("Stored study resource file is not available.");
        }
        try {
            return Files.newInputStream(target, StandardOpenOption.READ);
        } catch (IOException ex) {
            throw new IllegalStateException("Unable to read stored study resource file.");
        }
    }

    @Override
    public boolean exists(String storageKey) {
        if (storageKey == null || !SAFE_KEY_PATTERN.matcher(storageKey).matches()) {
            return false;
        }
        try {
            Path baseDir = resolveBaseDir();
            Path target = resolveContainedPath(baseDir, storageKey);
            return Files.exists(target, LinkOption.NOFOLLOW_LINKS)
                    && Files.isRegularFile(target, LinkOption.NOFOLLOW_LINKS);
        } catch (RuntimeException ex) {
            return false;
        }
    }

    @Override
    public boolean deleteIfExists(String storageKey) {
        if (storageKey == null || !SAFE_KEY_PATTERN.matcher(storageKey).matches()) {
            return false;
        }
        Path baseDir = resolveBaseDir();
        Path target = resolveContainedPath(baseDir, storageKey);
        try {
            if (Files.isSymbolicLink(target)) {
                return false;
            }
            return Files.deleteIfExists(target);
        } catch (IOException ex) {
            return false;
        }
    }

    private Path resolveBaseDir() {
        String configured = appProperties.studyResources() != null
                ? appProperties.studyResources().storageBaseDir()
                : null;
        boolean isProd = Arrays.asList(environment.getActiveProfiles()).contains("prod");

        if (configured == null || configured.isBlank()) {
            if (isProd) {
                throw new IllegalStateException(
                        "STUDY_RESOURCE_STORAGE_BASE_DIR must be explicitly configured in production."
                );
            }
            configured = Paths.get(System.getProperty("java.io.tmpdir"), "examthala-study-resources").toString();
        }

        Path baseDir = Paths.get(configured).toAbsolutePath().normalize();
        String privatePdfDir = appProperties.pdf() != null ? appProperties.pdf().storageBaseDir() : null;
        if (privatePdfDir != null && !privatePdfDir.isBlank()) {
            Path pdfRoot = Paths.get(privatePdfDir).toAbsolutePath().normalize();
            if (baseDir.equals(pdfRoot) || baseDir.startsWith(pdfRoot) || pdfRoot.startsWith(baseDir)) {
                throw new IllegalStateException(
                        "STUDY_RESOURCE_STORAGE_BASE_DIR must be isolated from PDF_STORAGE_BASE_DIR."
                );
            }
        }

        try {
            Files.createDirectories(baseDir);
            return baseDir.toRealPath(LinkOption.NOFOLLOW_LINKS);
        } catch (IOException ex) {
            throw new IllegalStateException("Configured study resource storage directory is unavailable.");
        }
    }

    private Path resolveContainedPath(Path baseDir, String storageKey) {
        if (storageKey == null || !SAFE_KEY_PATTERN.matcher(storageKey).matches()) {
            throw new BadRequestException("Invalid study resource storage reference.");
        }
        Path resolved = baseDir.resolve(storageKey).toAbsolutePath().normalize();
        if (!resolved.startsWith(baseDir)) {
            throw new BadRequestException("Resolved study resource path escapes configured storage root.");
        }
        if (Files.exists(resolved, LinkOption.NOFOLLOW_LINKS) && Files.isSymbolicLink(resolved)) {
            throw new BadRequestException("Symbolic link study resource targets are not allowed.");
        }
        return resolved;
    }
}
