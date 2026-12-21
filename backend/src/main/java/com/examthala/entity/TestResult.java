package com.examthala.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "test_results")
public class TestResult {

    @Id
    @Column(name = "attempt_id", length = 36, columnDefinition = "CHAR(36)", nullable = false, updatable = false)
    private String attemptId;

    @Column(name = "mock_test_id", length = 36, columnDefinition = "CHAR(36)", nullable = false)
    private String mockTestId;

    @Column(name = "test_version_id", length = 36, columnDefinition = "CHAR(36)", nullable = false)
    private String testVersionId;

    @Column(name = "mode", length = 16, nullable = false)
    private String mode;

    @Column(name = "completed_at", columnDefinition = "DATETIME(3)", nullable = false)
    private Instant completedAt;

    @Column(name = "time_taken_seconds", nullable = false)
    private int timeTakenSeconds;

    @Column(name = "total_questions", nullable = false)
    private int totalQuestions;

    @Column(name = "correct_count", nullable = false)
    private int correctCount;

    @Column(name = "incorrect_count", nullable = false)
    private int incorrectCount;

    @Column(name = "unattempted_count", nullable = false)
    private int unattemptedCount;

    @Column(name = "negative_marks_deducted", precision = 8, scale = 2, nullable = false)
    private BigDecimal negativeMarksDeducted = BigDecimal.ZERO;

    @Column(name = "final_score", precision = 8, scale = 2, nullable = false)
    private BigDecimal finalScore = BigDecimal.ZERO;

    @Column(name = "max_marks", precision = 8, scale = 2, nullable = false)
    private BigDecimal maxMarks = BigDecimal.ZERO;

    @Column(name = "accuracy_percent", precision = 5, scale = 1, nullable = false)
    private BigDecimal accuracyPercent = BigDecimal.ZERO;

    public String getAttemptId() {
        return attemptId;
    }

    public void setAttemptId(String attemptId) {
        this.attemptId = attemptId;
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

    public String getMode() {
        return mode;
    }

    public void setMode(String mode) {
        this.mode = mode;
    }

    public Instant getCompletedAt() {
        return completedAt;
    }

    public void setCompletedAt(Instant completedAt) {
        this.completedAt = completedAt;
    }

    public int getTimeTakenSeconds() {
        return timeTakenSeconds;
    }

    public void setTimeTakenSeconds(int timeTakenSeconds) {
        this.timeTakenSeconds = timeTakenSeconds;
    }

    public int getTotalQuestions() {
        return totalQuestions;
    }

    public void setTotalQuestions(int totalQuestions) {
        this.totalQuestions = totalQuestions;
    }

    public int getCorrectCount() {
        return correctCount;
    }

    public void setCorrectCount(int correctCount) {
        this.correctCount = correctCount;
    }

    public int getIncorrectCount() {
        return incorrectCount;
    }

    public void setIncorrectCount(int incorrectCount) {
        this.incorrectCount = incorrectCount;
    }

    public int getUnattemptedCount() {
        return unattemptedCount;
    }

    public void setUnattemptedCount(int unattemptedCount) {
        this.unattemptedCount = unattemptedCount;
    }

    public BigDecimal getNegativeMarksDeducted() {
        return negativeMarksDeducted;
    }

    public void setNegativeMarksDeducted(BigDecimal negativeMarksDeducted) {
        this.negativeMarksDeducted = negativeMarksDeducted;
    }

    public BigDecimal getFinalScore() {
        return finalScore;
    }

    public void setFinalScore(BigDecimal finalScore) {
        this.finalScore = finalScore;
    }

    public BigDecimal getMaxMarks() {
        return maxMarks;
    }

    public void setMaxMarks(BigDecimal maxMarks) {
        this.maxMarks = maxMarks;
    }

    public BigDecimal getAccuracyPercent() {
        return accuracyPercent;
    }

    public void setAccuracyPercent(BigDecimal accuracyPercent) {
        this.accuracyPercent = accuracyPercent;
    }
}
