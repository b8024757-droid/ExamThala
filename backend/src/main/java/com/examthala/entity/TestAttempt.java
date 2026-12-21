package com.examthala.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;

@Entity
@Table(name = "test_attempts")
public class TestAttempt extends BaseAuditableEntity {

    @Column(name = "mock_test_id", length = 36, columnDefinition = "CHAR(36)", nullable = false)
    private String mockTestId;

    @Column(name = "test_version_id", length = 36, columnDefinition = "CHAR(36)", nullable = false)
    private String testVersionId;

    @Column(name = "attempt_token_hash", length = 64, columnDefinition = "CHAR(64)", nullable = false, unique = true)
    private String attemptTokenHash;

    @Column(name = "mode", length = 16, nullable = false)
    private String mode;

    @Column(name = "language", length = 16, nullable = false)
    private String language;

    @Column(name = "started_at", columnDefinition = "DATETIME(3)", nullable = false)
    private Instant startedAt;

    @Column(name = "deadline_at", columnDefinition = "DATETIME(3)")
    private Instant deadlineAt;

    @Column(name = "submitted_at", columnDefinition = "DATETIME(3)")
    private Instant submittedAt;

    @Column(name = "submission_reason", length = 16)
    private String submissionReason;

    @Version
    @Column(name = "lock_version", nullable = false)
    private long lockVersion;

    public String getMockTestId() {
        return mockTestId;
    }

    public void setMockTestId(String mockTestId) {
        this.mockTestId = mockTestId;
    }

    public String getTestVersionId() {
        return testVersionId;
    }

    public void setTestVersionId(String testVersionId) {
        this.testVersionId = testVersionId;
    }

    public String getAttemptTokenHash() {
        return attemptTokenHash;
    }

    public void setAttemptTokenHash(String attemptTokenHash) {
        this.attemptTokenHash = attemptTokenHash;
    }

    public String getMode() {
        return mode;
    }

    public void setMode(String mode) {
        this.mode = mode;
    }

    public String getLanguage() {
        return language;
    }

    public void setLanguage(String language) {
        this.language = language;
    }

    public Instant getStartedAt() {
        return startedAt;
    }

    public void setStartedAt(Instant startedAt) {
        this.startedAt = startedAt;
    }

    public Instant getDeadlineAt() {
        return deadlineAt;
    }

    public void setDeadlineAt(Instant deadlineAt) {
        this.deadlineAt = deadlineAt;
    }

    public Instant getSubmittedAt() {
        return submittedAt;
    }

    public void setSubmittedAt(Instant submittedAt) {
        this.submittedAt = submittedAt;
    }

    public String getSubmissionReason() {
        return submissionReason;
    }

    public void setSubmissionReason(String submissionReason) {
        this.submissionReason = submissionReason;
    }

    public long getLockVersion() {
        return lockVersion;
    }

    public void setLockVersion(long lockVersion) {
        this.lockVersion = lockVersion;
    }
}
