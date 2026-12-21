package com.examthala.service.resource;

import java.io.InputStream;

/**
 * Isolated storage abstraction for verified, publicly downloadable study resource files.
 * Kept strictly separate from private PDF question-import storage ({@code PdfStorageService}).
 */
public interface StudyResourceStorageService {

    String store(String studyResourceId, String fileId, byte[] content);

    InputStream openStream(String storageKey);

    boolean exists(String storageKey);

    boolean deleteIfExists(String storageKey);
}
