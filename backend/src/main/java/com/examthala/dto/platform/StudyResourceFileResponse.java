package com.examthala.dto.platform;

import java.time.Instant;

/**
 * Public-safe verified study resource file metadata.
 * Never exposes internal storage keys or filesystem paths.
 */
public record StudyResourceFileResponse(
        String id,
        String studyResourceId,
        String fileName,
        String contentType,
        long fileSizeBytes,
        String sha256Checksum,
        Integer pageCount,
        Instant uploadedAt
) {}
