package com.examthala.entity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "pdf_import_jobs")
public class PdfImportJob extends BaseAuditableEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "examination_id", nullable = false)
    private Examination examination;

    @Column(name = "subject", length = 160, nullable = false)
    private String subject;

    @Column(name = "language", length = 16, nullable = false)
    private String language;

    @Column(name = "original_file_name", length = 255, nullable = false)
    private String originalFileName;

    @Column(name = "sanitized_file_name", length = 255, nullable = false)
    private String sanitizedFileName;

    @Column(name = "storage_key", length = 255, nullable = false, unique = true)
    private String storageKey;

    @Column(name = "file_size_bytes", nullable = false)
    private long fileSizeBytes;

    @Column(name = "file_size_mb", precision = 8, scale = 2, nullable = false)
    private BigDecimal fileSizeMb;

    @Column(name = "sha256_checksum", length = 64, columnDefinition = "CHAR(64)", nullable = false)
    private String sha256Checksum;

    @Column(name = "content_type", length = 100, nullable = false)
    private String contentType = "application/pdf";

    @Column(name = "total_pages", nullable = false)
    private int totalPages = 0;

    @Column(name = "processed_pages", nullable = false)
    private int processedPages = 0;

    @Column(name = "ocr_attempted", columnDefinition = "TINYINT(1)", nullable = false)
    private boolean ocrAttempted = false;

    @Column(name = "ocr_available", columnDefinition = "TINYINT(1)", nullable = false)
    private boolean ocrAvailable = false;

    @Column(name = "copyright_acknowledged", columnDefinition = "TINYINT(1)", nullable = false)
    private boolean copyrightAcknowledged = false;

    @Column(name = "status", length = 32, nullable = false)
    private String status = "uploading";

    @Column(name = "error_message", length = 1000)
    private String errorMessage;

    @Column(name = "retry_count", nullable = false)
    private int retryCount = 0;

    @Column(name = "cancel_requested", columnDefinition = "TINYINT(1)", nullable = false)
    private boolean cancelRequested = false;

    @Column(name = "last_heartbeat_at", columnDefinition = "DATETIME(3)")
    private Instant lastHeartbeatAt;

    @Column(name = "completed_at", columnDefinition = "DATETIME(3)")
    private Instant completedAt;

    @Column(name = "file_purged_at", columnDefinition = "DATETIME(3)")
    private Instant filePurgedAt;

    @Version
    @Column(name = "lock_version", nullable = false)
    private long lockVersion;

    @Column(name = "created_by_user_id", length = 36, columnDefinition = "CHAR(36)")
    private String createdByUserId;

    @OneToMany(mappedBy = "job", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("pageNumber ASC")
    private List<PdfImportJobOcrPage> ocrPages = new ArrayList<>();

    @OneToMany(mappedBy = "job", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("sourcePageNumber ASC, questionNumberInPaper ASC")
    private List<PdfImportExtractedQuestion> extractedQuestions = new ArrayList<>();

    public Examination getExamination() {
        return examination;
    }

    public void setExamination(Examination examination) {
        this.examination = examination;
    }

    public String getSubject() {
        return subject;
    }

    public void setSubject(String subject) {
        this.subject = subject;
    }

    public String getLanguage() {
        return language;
    }

    public void setLanguage(String language) {
        this.language = language;
    }

    public String getOriginalFileName() {
        return originalFileName;
    }

    public void setOriginalFileName(String originalFileName) {
        this.originalFileName = originalFileName;
    }

    public String getSanitizedFileName() {
        return sanitizedFileName;
    }

    public void setSanitizedFileName(String sanitizedFileName) {
        this.sanitizedFileName = sanitizedFileName;
    }

    public String getStorageKey() {
        return storageKey;
    }

    public void setStorageKey(String storageKey) {
        this.storageKey = storageKey;
    }

    public long getFileSizeBytes() {
        return fileSizeBytes;
    }

    public void setFileSizeBytes(long fileSizeBytes) {
        this.fileSizeBytes = fileSizeBytes;
    }

    public BigDecimal getFileSizeMb() {
        return fileSizeMb;
    }

    public void setFileSizeMb(BigDecimal fileSizeMb) {
        this.fileSizeMb = fileSizeMb;
    }

    public String getSha256Checksum() {
        return sha256Checksum;
    }

    public void setSha256Checksum(String sha256Checksum) {
        this.sha256Checksum = sha256Checksum;
    }

    public String getContentType() {
        return contentType;
    }

    public void setContentType(String contentType) {
        this.contentType = contentType;
    }

    public int getTotalPages() {
        return totalPages;
    }

    public void setTotalPages(int totalPages) {
        this.totalPages = totalPages;
    }

    public int getProcessedPages() {
        return processedPages;
    }

    public void setProcessedPages(int processedPages) {
        this.processedPages = processedPages;
    }

    public boolean isOcrAttempted() {
        return ocrAttempted;
    }

    public void setOcrAttempted(boolean ocrAttempted) {
        this.ocrAttempted = ocrAttempted;
    }

    public boolean isOcrAvailable() {
        return ocrAvailable;
    }

    public void setOcrAvailable(boolean ocrAvailable) {
        this.ocrAvailable = ocrAvailable;
    }

    public boolean isCopyrightAcknowledged() {
        return copyrightAcknowledged;
    }

    public void setCopyrightAcknowledged(boolean copyrightAcknowledged) {
        this.copyrightAcknowledged = copyrightAcknowledged;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getErrorMessage() {
        return errorMessage;
    }

    public void setErrorMessage(String errorMessage) {
        this.errorMessage = errorMessage;
    }

    public int getRetryCount() {
        return retryCount;
    }

    public void setRetryCount(int retryCount) {
        this.retryCount = retryCount;
    }

    public boolean isCancelRequested() {
        return cancelRequested;
    }

    public void setCancelRequested(boolean cancelRequested) {
        this.cancelRequested = cancelRequested;
    }

    public Instant getLastHeartbeatAt() {
        return lastHeartbeatAt;
    }

    public void setLastHeartbeatAt(Instant lastHeartbeatAt) {
        this.lastHeartbeatAt = lastHeartbeatAt;
    }

    public Instant getCompletedAt() {
        return completedAt;
    }

    public void setCompletedAt(Instant completedAt) {
        this.completedAt = completedAt;
    }

    public Instant getFilePurgedAt() {
        return filePurgedAt;
    }

    public void setFilePurgedAt(Instant filePurgedAt) {
        this.filePurgedAt = filePurgedAt;
    }

    public long getLockVersion() {
        return lockVersion;
    }

    public void setLockVersion(long lockVersion) {
        this.lockVersion = lockVersion;
    }

    public String getCreatedByUserId() {
        return createdByUserId;
    }

    public void setCreatedByUserId(String createdByUserId) {
        this.createdByUserId = createdByUserId;
    }

    public List<PdfImportJobOcrPage> getOcrPages() {
        return ocrPages;
    }

    public void setOcrPages(List<PdfImportJobOcrPage> ocrPages) {
        this.ocrPages = ocrPages;
    }

    public List<PdfImportExtractedQuestion> getExtractedQuestions() {
        return extractedQuestions;
    }

    public void setExtractedQuestions(List<PdfImportExtractedQuestion> extractedQuestions) {
        this.extractedQuestions = extractedQuestions;
    }
}
