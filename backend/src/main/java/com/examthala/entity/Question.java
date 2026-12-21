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
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "questions")
public class Question extends BaseAuditableEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "examination_id", nullable = false)
    private Examination examination;

    @Column(name = "subject", length = 160, nullable = false)
    private String subject;

    @Column(name = "topic", length = 200, nullable = false)
    private String topic;

    @Column(name = "difficulty", length = 16, nullable = false)
    private String difficulty;

    @Column(name = "language", length = 16, nullable = false)
    private String language;

    @Column(name = "source", length = 24, nullable = false)
    private String source;

    @Column(name = "pdf_import_job_id", length = 36, columnDefinition = "CHAR(36)")
    private String pdfImportJobId;

    @Column(name = "source_page_number")
    private Integer sourcePageNumber;

    @Column(name = "text_en", columnDefinition = "TEXT", nullable = false)
    private String textEn;

    @Column(name = "text_ta", columnDefinition = "TEXT")
    private String textTa;

    @Column(name = "correct_option_id", length = 36, columnDefinition = "CHAR(36)")
    private String correctOptionId;

    @Column(name = "explanation_en", columnDefinition = "TEXT")
    private String explanationEn;

    @Column(name = "explanation_ta", columnDefinition = "TEXT")
    private String explanationTa;

    @Column(name = "marks", precision = 6, scale = 2, nullable = false)
    private BigDecimal marks = BigDecimal.ONE;

    @Column(name = "negative_marks", precision = 6, scale = 2, nullable = false)
    private BigDecimal negativeMarks = BigDecimal.ZERO;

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

    @Column(name = "verification_status", length = 24, nullable = false)
    private String verificationStatus = "needs_review";

    @Column(name = "duplicate_similarity_percent", precision = 5, scale = 2)
    private BigDecimal duplicateSimilarityPercent;

    @Column(name = "extraction_warning", length = 500)
    private String extractionWarning;

    @Column(name = "is_archived", columnDefinition = "TINYINT(1)", nullable = false)
    private boolean archived = false;

    @Column(name = "created_by_user_id", length = 36, columnDefinition = "CHAR(36)")
    private String createdByUserId;

    @Column(name = "updated_by_user_id", length = 36, columnDefinition = "CHAR(36)")
    private String updatedByUserId;

    @OneToMany(mappedBy = "question", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("optionOrder ASC")
    private List<QuestionOption> options = new ArrayList<>();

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

    public String getSource() {
        return source;
    }

    public void setSource(String source) {
        this.source = source;
    }

    public String getPdfImportJobId() {
        return pdfImportJobId;
    }

    public void setPdfImportJobId(String pdfImportJobId) {
        this.pdfImportJobId = pdfImportJobId;
    }

    public Integer getSourcePageNumber() {
        return sourcePageNumber;
    }

    public void setSourcePageNumber(Integer sourcePageNumber) {
        this.sourcePageNumber = sourcePageNumber;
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

    public String getVerificationStatus() {
        return verificationStatus;
    }

    public void setVerificationStatus(String verificationStatus) {
        this.verificationStatus = verificationStatus;
    }

    public BigDecimal getDuplicateSimilarityPercent() {
        return duplicateSimilarityPercent;
    }

    public void setDuplicateSimilarityPercent(BigDecimal duplicateSimilarityPercent) {
        this.duplicateSimilarityPercent = duplicateSimilarityPercent;
    }

    public String getExtractionWarning() {
        return extractionWarning;
    }

    public void setExtractionWarning(String extractionWarning) {
        this.extractionWarning = extractionWarning;
    }

    public boolean isArchived() {
        return archived;
    }

    public void setArchived(boolean archived) {
        this.archived = archived;
    }

    public String getCreatedByUserId() {
        return createdByUserId;
    }

    public void setCreatedByUserId(String createdByUserId) {
        this.createdByUserId = createdByUserId;
    }

    public String getUpdatedByUserId() {
        return updatedByUserId;
    }

    public void setUpdatedByUserId(String updatedByUserId) {
        this.updatedByUserId = updatedByUserId;
    }

    public List<QuestionOption> getOptions() {
        return options;
    }

    public void setOptions(List<QuestionOption> options) {
        this.options = options;
    }
}
