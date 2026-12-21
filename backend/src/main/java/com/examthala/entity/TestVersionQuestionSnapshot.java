package com.examthala.entity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "test_version_question_snapshots")
public class TestVersionQuestionSnapshot {

    @Id
    @Column(name = "id", length = 36, columnDefinition = "CHAR(36)", nullable = false, updatable = false)
    private String id;

    @Column(name = "test_version_id", length = 36, columnDefinition = "CHAR(36)", nullable = false)
    private String testVersionId;

    @Column(name = "section_id", length = 36, columnDefinition = "CHAR(36)", nullable = false)
    private String sectionId;

    @Column(name = "question_id", length = 36, columnDefinition = "CHAR(36)", nullable = false)
    private String questionId;

    @Column(name = "question_order", nullable = false)
    private int questionOrder;

    @Column(name = "subject", length = 160, nullable = false)
    private String subject;

    @Column(name = "topic", length = 200, nullable = false)
    private String topic;

    @Column(name = "difficulty", length = 16, nullable = false)
    private String difficulty;

    @Column(name = "language", length = 16, nullable = false)
    private String language;

    @Column(name = "text_en", columnDefinition = "TEXT", nullable = false)
    private String textEn;

    @Column(name = "text_ta", columnDefinition = "TEXT")
    private String textTa;

    @Column(name = "correct_option_id", length = 36, columnDefinition = "CHAR(36)", nullable = false)
    private String correctOptionId;

    @Column(name = "explanation_en", columnDefinition = "TEXT")
    private String explanationEn;

    @Column(name = "explanation_ta", columnDefinition = "TEXT")
    private String explanationTa;

    @Column(name = "marks", precision = 6, scale = 2, nullable = false)
    private BigDecimal marks;

    @Column(name = "negative_marks", precision = 6, scale = 2, nullable = false)
    private BigDecimal negativeMarks;

    @Column(name = "media_type", length = 16)
    private String mediaType;

    @Column(name = "media_label", length = 240)
    private String mediaLabel;

    @Column(name = "media_content", columnDefinition = "TEXT")
    private String mediaContent;

    @Column(name = "media_table_headers_json", columnDefinition = "JSON")
    private String mediaTableHeadersJson;

    @Column(name = "media_table_rows_json", columnDefinition = "JSON")
    private String mediaTableRowsJson;

    @Column(name = "snapshotted_at", columnDefinition = "DATETIME(3)", nullable = false)
    private Instant snapshottedAt = Instant.now();

    @OneToMany(mappedBy = "questionSnapshot", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("optionOrder ASC")
    private List<TestVersionOptionSnapshot> options = new ArrayList<>();

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getTestVersionId() {
        return testVersionId;
    }

    public void setTestVersionId(String testVersionId) {
        this.testVersionId = testVersionId;
    }

    public String getSectionId() {
        return sectionId;
    }

    public void setSectionId(String sectionId) {
        this.sectionId = sectionId;
    }

    public String getQuestionId() {
        return questionId;
    }

    public void setQuestionId(String questionId) {
        this.questionId = questionId;
    }

    public int getQuestionOrder() {
        return questionOrder;
    }

    public void setQuestionOrder(int questionOrder) {
        this.questionOrder = questionOrder;
    }

    public String getSubject() {
        return subject;
    }

    public void setSubject(String subject) {
        this.subject = subject;
    }

    public String getTopic() {
        return topic;
    }

    public void setTopic(String topic) {
        this.topic = topic;
    }

    public String getDifficulty() {
        return difficulty;
    }

    public void setDifficulty(String difficulty) {
        this.difficulty = difficulty;
    }

    public String getLanguage() {
        return language;
    }

    public void setLanguage(String language) {
        this.language = language;
    }

    public String getTextEn() {
        return textEn;
    }

    public void setTextEn(String textEn) {
        this.textEn = textEn;
    }

    public String getTextTa() {
        return textTa;
    }

    public void setTextTa(String textTa) {
        this.textTa = textTa;
    }

    public String getCorrectOptionId() {
        return correctOptionId;
    }

    public void setCorrectOptionId(String correctOptionId) {
        this.correctOptionId = correctOptionId;
    }

    public String getExplanationEn() {
        return explanationEn;
    }

    public void setExplanationEn(String explanationEn) {
        this.explanationEn = explanationEn;
    }

    public String getExplanationTa() {
        return explanationTa;
    }

    public void setExplanationTa(String explanationTa) {
        this.explanationTa = explanationTa;
    }

    public BigDecimal getMarks() {
        return marks;
    }

    public void setMarks(BigDecimal marks) {
        this.marks = marks;
    }

    public BigDecimal getNegativeMarks() {
        return negativeMarks;
    }

    public void setNegativeMarks(BigDecimal negativeMarks) {
        this.negativeMarks = negativeMarks;
    }

    public String getMediaType() {
        return mediaType;
    }

    public void setMediaType(String mediaType) {
        this.mediaType = mediaType;
    }

    public String getMediaLabel() {
        return mediaLabel;
    }

    public void setMediaLabel(String mediaLabel) {
        this.mediaLabel = mediaLabel;
    }

    public String getMediaContent() {
        return mediaContent;
    }

    public void setMediaContent(String mediaContent) {
        this.mediaContent = mediaContent;
    }

    public String getMediaTableHeadersJson() {
        return mediaTableHeadersJson;
    }

    public void setMediaTableHeadersJson(String mediaTableHeadersJson) {
        this.mediaTableHeadersJson = mediaTableHeadersJson;
    }

    public String getMediaTableRowsJson() {
        return mediaTableRowsJson;
    }

    public void setMediaTableRowsJson(String mediaTableRowsJson) {
        this.mediaTableRowsJson = mediaTableRowsJson;
    }

    public Instant getSnapshottedAt() {
        return snapshottedAt;
    }

    public void setSnapshottedAt(Instant snapshottedAt) {
        this.snapshottedAt = snapshottedAt;
    }

    public List<TestVersionOptionSnapshot> getOptions() {
        return options;
    }

    public void setOptions(List<TestVersionOptionSnapshot> options) {
        this.options = options;
    }
}
