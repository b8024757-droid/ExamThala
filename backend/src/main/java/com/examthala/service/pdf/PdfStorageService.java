package com.examthala.service.pdf;

import java.io.InputStream;

/**
 * Storage abstraction for uploaded question-paper PDFs.
 * Allows plugging in cloud object storage (S3, GCS, Azure Blob) in the future
 * without modifying PDF import business logic or exposing internal paths.
 */
public interface PdfStorageService {

    /**
     * Persists validated PDF bytes under an opaque, caller-independent storage key.
     *
     * @param jobId unique PDF import job UUID
     * @param content validated PDF bytes
     * @return opaque storage key persisted in pdf_import_jobs.storage_key
     */
    String store(String jobId, byte[] content);

    /**
     * Opens a stream for reading a previously stored PDF.
     */
    InputStream openStream(String storageKey);

    /**
     * Checks whether the stored PDF still exists on the backing store.
     */
    boolean exists(String storageKey);

    /**
     * Deletes a stored PDF if present. Safe to invoke repeatedly.
     */
    boolean deleteIfExists(String storageKey);
}
