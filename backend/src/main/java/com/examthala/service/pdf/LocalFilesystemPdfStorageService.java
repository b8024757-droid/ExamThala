package com.examthala.service.pdf;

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
import java.util.regex.Pattern;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Service;

/**
 * Local persistent filesystem implementation of {@link PdfStorageService}.
 * Enforces opaque UUID-based storage keys, strict canonical path containment,
 * symlink rejection, and zero exposure of internal filesystem paths.
 */
@Service
public class LocalFilesystemPdfStorageService implements PdfStorageService {

    private static final Pattern SAFE_KEY_PATTERN =
            Pattern.compile("^[0-9]{4}/[0-9]{2}/[a-f0-9-]{36}\\.pdf$");
    private static final Pattern SAFE_JOB_ID_PATTERN =
            Pattern.compile("^[a-f0-9-]{36}$");

    private final AppProperties appProperties;
    private final Environment environment;

    public LocalFilesystemPdfStorageService(AppProperties appProperties, Environment environment) {
        this.appProperties = appProperties;
        this.environment = environment;
    }

    @Override
    public String store(String jobId, byte[] content) {
        if (jobId == null || !SAFE_JOB_ID_PATTERN.matcher(jobId.toLowerCase()).matches()) {
            throw new BadRequestException("Invalid job identifier for PDF storage.");
        }
        if (content == null || content.length == 0) {
            throw new BadRequestException("Cannot store an empty PDF file.");
        }
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        String storageKey = String.format("%04d/%02d/%s.pdf", today.getYear(), today.getMonthValue(), jobId.toLowerCase());
        Path baseDir = resolveBaseDir();
        Path target = resolveContainedPath(baseDir, storageKey);

        try {
            Files.createDirectories(target.getParent());
            Files.write(target, content, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
            return storageKey;
        } catch (IOException ex) {
            throw new IllegalStateException("Unable to persist uploaded PDF file to configured storage.");
        }
    }

    @Override
    public InputStream openStream(String storageKey) {
        Path baseDir = resolveBaseDir();
        Path target = resolveContainedPath(baseDir, storageKey);
        if (!Files.exists(target, LinkOption.NOFOLLOW_LINKS) || !Files.isRegularFile(target, LinkOption.NOFOLLOW_LINKS)) {
            throw new ResourceNotFoundException("Stored PDF file is no longer available.");
        }
        try {
            return Files.newInputStream(target, StandardOpenOption.READ);
        } catch (IOException ex) {
            throw new IllegalStateException("Unable to read stored PDF file.");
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
        String configured = appProperties.pdf() != null ? appProperties.pdf().storageBaseDir() : null;
        if (configured == null || configured.isBlank()) {
            boolean isProd = Arrays.asList(environment.getActiveProfiles()).contains("prod");
            if (isProd) {
                throw new IllegalStateException("PDF_STORAGE_BASE_DIR must be explicitly configured in production.");
            }
            configured = Paths.get(System.getProperty("java.io.tmpdir"), "examthala-pdf-storage").toString();
        }
        Path baseDir = Paths.get(configured).toAbsolutePath().normalize();
        try {
            Files.createDirectories(baseDir);
            return baseDir.toRealPath(LinkOption.NOFOLLOW_LINKS);
        } catch (IOException ex) {
            throw new IllegalStateException("Configured PDF storage directory is unavailable or not writable.");
        }
    }

    private Path resolveContainedPath(Path baseDir, String storageKey) {
        if (storageKey == null || !SAFE_KEY_PATTERN.matcher(storageKey).matches()) {
            throw new BadRequestException("Invalid PDF storage reference.");
        }
        Path resolved = baseDir.resolve(storageKey).toAbsolutePath().normalize();
        if (!resolved.startsWith(baseDir)) {
            throw new BadRequestException("Resolved PDF storage path escapes configured storage root.");
        }
        if (Files.exists(resolved, LinkOption.NOFOLLOW_LINKS) && Files.isSymbolicLink(resolved)) {
            throw new BadRequestException("Symbolic link storage targets are not allowed.");
        }
        return resolved;
    }
}
