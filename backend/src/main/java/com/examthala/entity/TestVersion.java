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
@Table(name = "test_versions")
public class TestVersion extends BaseAuditableEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "mock_test_id", nullable = false)
    private MockTest mockTest;

    @Column(name = "version_number", length = 24, nullable = false)
    private String versionNumber;

    @Column(name = "editorial_status", length = 24, nullable = false)
    private String editorialStatus = "draft";

    @Column(name = "is_locked_by_attempts", columnDefinition = "TINYINT(1)", nullable = false)
    private boolean lockedByAttempts = false;

    @Column(name = "attempt_count", nullable = false)
    private int attemptCount = 0;

    @Version
    @Column(name = "lock_version", nullable = false)
    private long lockVersion;

    @Column(name = "duration_minutes", nullable = false)
    private int durationMinutes = 30;

    @Column(name = "timed_mode_supported", columnDefinition = "TINYINT(1)", nullable = false)
    private boolean timedModeSupported = true;

    @Column(name = "untimed_mode_supported", columnDefinition = "TINYINT(1)", nullable = false)
    private boolean untimedModeSupported = true;

    @Column(name = "marks_per_correct", precision = 6, scale = 2, nullable = false)
    private BigDecimal marksPerCorrect = BigDecimal.ONE;

    @Column(name = "negative_mark_per_wrong", precision = 6, scale = 2, nullable = false)
    private BigDecimal negativeMarkPerWrong = BigDecimal.ZERO;

    @Column(name = "shuffle_questions", columnDefinition = "TINYINT(1)", nullable = false)
    private boolean shuffleQuestions = true;

    @Column(name = "shuffle_options", columnDefinition = "TINYINT(1)", nullable = false)
    private boolean shuffleOptions = true;

    @Column(name = "allow_reattempt", columnDefinition = "TINYINT(1)", nullable = false)
    private boolean allowReattempt = true;

    @Column(name = "allow_answer_review", columnDefinition = "TINYINT(1)", nullable = false)
    private boolean allowAnswerReview = true;

    @Column(name = "scheduled_publish_at", columnDefinition = "DATETIME(3)")
    private Instant scheduledPublishAt;

    @Column(name = "availability_start", columnDefinition = "DATETIME(3)")
    private Instant availabilityStart;

    @Column(name = "availability_end", columnDefinition = "DATETIME(3)")
    private Instant availabilityEnd;

    @Column(name = "published_at", columnDefinition = "DATETIME(3)")
    private Instant publishedAt;

    @OneToMany(mappedBy = "testVersion", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("sectionOrder ASC")
    private List<TestVersionSection> sections = new ArrayList<>();

    public MockTest getMockTest() {
        return mockTest;
    }

    public void setMockTest(MockTest mockTest) {
        this.mockTest = mockTest;
    }

    public String getVersionNumber() {
        return versionNumber;
    }

    public void setVersionNumber(String versionNumber) {
        this.versionNumber = versionNumber;
    }

    public String getEditorialStatus() {
        return editorialStatus;
    }

    public void setEditorialStatus(String editorialStatus) {
        this.editorialStatus = editorialStatus;
    }

    public boolean isLockedByAttempts() {
        return lockedByAttempts;
    }

    public void setLockedByAttempts(boolean lockedByAttempts) {
        this.lockedByAttempts = lockedByAttempts;
    }

    public int getAttemptCount() {
        return attemptCount;
    }

    public void setAttemptCount(int attemptCount) {
        this.attemptCount = attemptCount;
    }

    public long getLockVersion() {
        return lockVersion;
    }

    public void setLockVersion(long lockVersion) {
        this.lockVersion = lockVersion;
    }

    public int getDurationMinutes() {
        return durationMinutes;
    }

    public void setDurationMinutes(int durationMinutes) {
        this.durationMinutes = durationMinutes;
    }

    public boolean isTimedModeSupported() {
        return timedModeSupported;
    }

    public void setTimedModeSupported(boolean timedModeSupported) {
        this.timedModeSupported = timedModeSupported;
    }

    public boolean isUntimedModeSupported() {
        return untimedModeSupported;
    }

    public void setUntimedModeSupported(boolean untimedModeSupported) {
        this.untimedModeSupported = untimedModeSupported;
    }

    public BigDecimal getMarksPerCorrect() {
        return marksPerCorrect;
    }

    public void setMarksPerCorrect(BigDecimal marksPerCorrect) {
        this.marksPerCorrect = marksPerCorrect;
    }

    public BigDecimal getNegativeMarkPerWrong() {
        return negativeMarkPerWrong;
    }

    public void setNegativeMarkPerWrong(BigDecimal negativeMarkPerWrong) {
        this.negativeMarkPerWrong = negativeMarkPerWrong;
    }

    public boolean isShuffleQuestions() {
        return shuffleQuestions;
    }

    public void setShuffleQuestions(boolean shuffleQuestions) {
        this.shuffleQuestions = shuffleQuestions;
    }

    public boolean isShuffleOptions() {
        return shuffleOptions;
    }

    public void setShuffleOptions(boolean shuffleOptions) {
        this.shuffleOptions = shuffleOptions;
    }

    public boolean isAllowReattempt() {
        return allowReattempt;
    }

    public void setAllowReattempt(boolean allowReattempt) {
        this.allowReattempt = allowReattempt;
    }

    public boolean isAllowAnswerReview() {
        return allowAnswerReview;
    }

    public void setAllowAnswerReview(boolean allowAnswerReview) {
        this.allowAnswerReview = allowAnswerReview;
    }

    public Instant getScheduledPublishAt() {
        return scheduledPublishAt;
    }

    public void setScheduledPublishAt(Instant scheduledPublishAt) {
        this.scheduledPublishAt = scheduledPublishAt;
    }

    public Instant getAvailabilityStart() {
        return availabilityStart;
    }

    public void setAvailabilityStart(Instant availabilityStart) {
        this.availabilityStart = availabilityStart;
    }

    public Instant getAvailabilityEnd() {
        return availabilityEnd;
    }

    public void setAvailabilityEnd(Instant availabilityEnd) {
        this.availabilityEnd = availabilityEnd;
    }

    public Instant getPublishedAt() {
        return publishedAt;
    }

    public void setPublishedAt(Instant publishedAt) {
        this.publishedAt = publishedAt;
    }

    public List<TestVersionSection> getSections() {
        return sections;
    }

    public void setSections(List<TestVersionSection> sections) {
        this.sections = sections;
    }
}
