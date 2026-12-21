package com.examthala.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "question_issue_reports")
public class QuestionIssueReport {

    @Id
    @Column(name = "id", length = 36, columnDefinition = "CHAR(36)", nullable = false, updatable = false)
    private String id;

    @Column(name = "question_id", length = 36, columnDefinition = "CHAR(36)", nullable = false)
    private String questionId;

    @Column(name = "mock_test_id", length = 36, columnDefinition = "CHAR(36)", nullable = false)
    private String mockTestId;

    @Column(name = "test_version_id", length = 36, columnDefinition = "CHAR(36)", nullable = false)
    private String testVersionId;

    @Column(name = "attempt_id", length = 36, columnDefinition = "CHAR(36)")
    private String attemptId;

    @Column(name = "issue_category", length = 64, nullable = false)
    private String issueCategory;

    @Column(name = "details", length = 500, nullable = false)
    private String details;

    @Column(name = "reported_at", columnDefinition = "DATETIME(3)", nullable = false)
    private Instant reportedAt = Instant.now();

    @Column(name = "status", length = 16, nullable = false)
    private String status = "open";

    @Column(name = "resolution_note", length = 500)
    private String resolutionNote;

    @Column(name = "resolved_by_user_id", length = 36, columnDefinition = "CHAR(36)")
    private String resolvedByUserId;

    @Column(name = "updated_at", columnDefinition = "DATETIME(3)", nullable = false)
    private Instant updatedAt = Instant.now();

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getQuestionId() {
        return questionId;
    }

    public void setQuestionId(String questionId) {
        this.questionId = questionId;
    }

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

    public String getAttemptId() {
        return attemptId;
    }

    public void setAttemptId(String attemptId) {
        this.attemptId = attemptId;
    }

    public String getIssueCategory() {
        return issueCategory;
    }

    public void setIssueCategory(String issueCategory) {
        this.issueCategory = issueCategory;
    }

    public String getDetails() {
        return details;
    }

    public void setDetails(String details) {
        this.details = details;
    }

    public Instant getReportedAt() {
        return reportedAt;
    }

    public void setReportedAt(Instant reportedAt) {
        this.reportedAt = reportedAt;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getResolutionNote() {
        return resolutionNote;
    }

    public void setResolutionNote(String resolutionNote) {
        this.resolutionNote = resolutionNote;
    }

    public String getResolvedByUserId() {
        return resolvedByUserId;
    }

    public void setResolvedByUserId(String resolvedByUserId) {
        this.resolvedByUserId = resolvedByUserId;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }
}
